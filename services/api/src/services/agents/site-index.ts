/** Shared durable queue for employer career sites. */
import { query, withTransaction } from "../../db/pool.js";
import type { SitemapFetchRecord } from "../engine/discover.js";

export interface ClaimedCareerSite {
  url: string;
  domain: string;
  leaseToken: string;
}

/** Seed the site index from registered employers and discovered job domains. */
export async function seedCareerSites(): Promise<void> {
  // The target table's domain column references the site index table.
  await query(
    `INSERT INTO discovery_known_sources (domain, source_type, jobs_found, created_at)
     SELECT DISTINCT lower(regexp_replace(url, '^https?://([^/:?#]+).*$','\\1')),
            'careers_page', 0, now()
       FROM job_sources
      WHERE type = 'company_web' AND url ~* '^https?://'
        AND NOT EXISTS (
          SELECT 1 FROM discovery_known_sources known
           WHERE known.domain = lower(regexp_replace(job_sources.url, '^https?://([^/:?#]+).*$','\\1'))
        )
     ON CONFLICT (domain) DO NOTHING`,
  );
  await query(
    `INSERT INTO discovery_known_sources (domain, source_type, jobs_found, created_at)
     SELECT DISTINCT lower(regexp_replace(source_url, '^https?://([^/:?#]+).*$','\\1')),
            'careers_page', 0, now()
       FROM discovery_candidates
      WHERE source_url ~* '^https?://'
        AND source_url !~* '(greenhouse|lever|ashbyhq|workable|smartrecruiters|recruitee|myworkdayjobs|oraclecloud)\\.'
        AND NOT EXISTS (
          SELECT 1 FROM discovery_known_sources known
           WHERE known.domain = lower(regexp_replace(discovery_candidates.source_url, '^https?://([^/:?#]+).*$','\\1'))
        )
     ON CONFLICT (domain) DO NOTHING`,
  );

  await query(
    `INSERT INTO discovery_platform_targets (url, kind, priority, domain, created_at, updated_at)
     SELECT DISTINCT ON (lower(regexp_replace(s.url, '^https?://([^/:?#]+).*$','\\1')))
            s.url, 'careers', 50,
            lower(regexp_replace(s.url, '^https?://([^/:?#]+).*$','\\1')), now(), now()
       FROM job_sources s
      WHERE s.type = 'company_web' AND s.url ~* '^https?://'
        AND NOT EXISTS (
          SELECT 1 FROM discovery_platform_targets existing WHERE existing.url = s.url
        )
      ORDER BY lower(regexp_replace(s.url, '^https?://([^/:?#]+).*$','\\1')),
               s.last_checked_at ASC NULLS FIRST, s.created_at ASC
     ON CONFLICT (url) DO UPDATE
       SET domain = COALESCE(discovery_platform_targets.domain, EXCLUDED.domain),
           updated_at = now()`,
  );
  await query(
    `INSERT INTO discovery_platform_targets (url, kind, priority, domain, created_at, updated_at)
     SELECT DISTINCT 'https://' || known.domain,
            'careers', 10,
            known.domain, now(), now()
       FROM discovery_known_sources known
      WHERE known.source_type = 'careers_page'
        AND NOT EXISTS (
          SELECT 1 FROM discovery_platform_targets existing
           WHERE existing.domain = known.domain
        )
     ON CONFLICT (url) DO NOTHING`,
  );
}

/** Claim due sites atomically so concurrent workers do not crawl the same site. */
export async function claimCareerSites(limit: number): Promise<ClaimedCareerSite[]> {
  await seedCareerSites();
  return withTransaction(async (client) => {
    const result = await client.query<{
      url: string;
      domain: string | null;
      lease_token: string;
    }>(
      `WITH due AS (
         SELECT DISTINCT ON (t.domain)
                t.url, t.domain, t.priority, t.next_allowed_at, t.last_seen
           FROM discovery_platform_targets t
          WHERE t.enabled = true
            AND t.kind IN ('careers', 'company_web')
            AND t.domain IS NOT NULL
            AND (t.next_allowed_at IS NULL OR t.next_allowed_at <= now())
            AND (t.lease_until IS NULL OR t.lease_until < now())
            AND NOT EXISTS (
              SELECT 1 FROM discovery_domain_leases active
               WHERE active.domain = t.domain AND active.lease_until > now()
            )
          ORDER BY t.domain, t.priority DESC, t.demand_score DESC, t.next_allowed_at ASC NULLS FIRST,
                   t.last_seen ASC NULLS FIRST
       ), requested AS (
         SELECT url, domain, gen_random_uuid() AS lease_token
           FROM due
          ORDER BY priority DESC, demand_score DESC, next_allowed_at ASC NULLS FIRST, last_seen ASC NULLS FIRST
          LIMIT $1
       ), leases AS (
         INSERT INTO discovery_domain_leases (domain, lease_token, lease_until, updated_at)
         SELECT domain, lease_token, now() + interval '10 minutes', now()
           FROM requested
         ON CONFLICT (domain) DO UPDATE
           SET lease_token = EXCLUDED.lease_token,
               lease_until = EXCLUDED.lease_until,
               updated_at = now()
         WHERE discovery_domain_leases.lease_until <= now()
         RETURNING domain, lease_token
       )
       UPDATE discovery_platform_targets t
          SET lease_token = leases.lease_token,
              lease_until = now() + interval '10 minutes',
              next_allowed_at = now() + interval '10 minutes',
              updated_at = now()
         FROM requested JOIN leases USING (domain, lease_token)
        WHERE t.url = requested.url AND t.domain = requested.domain
       RETURNING t.url, t.domain, t.lease_token`,
      [Math.max(0, Math.min(100, Math.floor(limit)))],
    );
    return result.rows.map((row) => ({
      url: row.url,
      domain: row.domain ?? new URL(row.url).hostname.toLowerCase(),
      leaseToken: row.lease_token,
    }));
  });
}

/** Record site health and schedule the next refresh. */
export async function finishCareerSite(
  site: ClaimedCareerSite,
  outcome: { jobsFound: number; error?: string },
): Promise<void> {
  const success = !outcome.error;
  const nextHours = success ? (outcome.jobsFound > 0 ? 2 : 12) : 1;

  await withTransaction(async (client) => {
    const updated = await client.query(
      `UPDATE discovery_platform_targets
          SET jobs_found = $3,
              last_seen = now(),
              next_allowed_at = now() + make_interval(hours => CASE
                WHEN $5 THEN $4
                ELSE LEAST(24, power(2, LEAST(consecutive_failures, 4))::integer)
              END),
              demand_score = LEAST(100, GREATEST(0, demand_score + CASE
                WHEN $5 AND $3 > 0 THEN LEAST($3, 10) * 2
                WHEN $5 THEN -1
                ELSE 0
              END)),
              consecutive_failures = CASE WHEN $5 THEN 0 ELSE consecutive_failures + 1 END,
              last_error = $6,
              lease_token = NULL,
              lease_until = NULL,
              crawl_state = CASE WHEN $5 THEN 'active' ELSE 'backoff' END,
              updated_at = now()
        WHERE url = $1 AND domain = $2 AND lease_token = $7`,
      [site.url, site.domain, outcome.jobsFound, nextHours, success, outcome.error ?? null, site.leaseToken],
    );
    // A timed-out worker must not overwrite the result from a newer lease.
    if (updated.rowCount !== 1) return;

    await client.query(
      `UPDATE discovery_known_sources
          SET source_type = CASE WHEN source_type = 'ats' THEN source_type ELSE 'careers_page' END,
              jobs_found = $2, last_seen = now(),
              indexed_at = CASE WHEN $5 THEN now() ELSE indexed_at END,
              index_status = CASE WHEN $5 THEN 'indexed' ELSE 'stale' END,
              capacity_score = GREATEST(0, LEAST(100, capacity_score + CASE WHEN $5 THEN 5 ELSE -15 END)),
              crawl_state = $3, last_error = $4
        WHERE domain = $1`,
      [site.domain, outcome.jobsFound, success ? "active" : "backoff", outcome.error ?? null, success],
    );
    await client.query(
      `DELETE FROM discovery_domain_leases WHERE domain = $1 AND lease_token = $2`,
      [site.domain, site.leaseToken],
    );
  });
}

/** Persist sitemap discoveries so later workers can monitor source coverage. */
export async function recordSitemaps(
  domain: string,
  sitemaps: SitemapFetchRecord[],
): Promise<void> {
  if (sitemaps.length === 0) return;
  const validLastmod = (raw: string | null): string | null => {
    if (!raw) return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  };

  await query(
    `UPDATE discovery_known_sources SET sitemap_url = $2 WHERE domain = $1`,
    [domain, sitemaps[0]!.url],
  );
  for (const sitemap of sitemaps) {
    await query(
      `INSERT INTO discovery_sitemaps
         (domain, sitemap_url, status, lastmod, urls_discovered, urls_changed, last_fetched_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 0, now(), now())
       ON CONFLICT (domain, sitemap_url) DO UPDATE
         SET status = EXCLUDED.status,
             lastmod = COALESCE(EXCLUDED.lastmod, discovery_sitemaps.lastmod),
             urls_discovered = EXCLUDED.urls_discovered,
             urls_changed = CASE
               WHEN discovery_sitemaps.lastmod IS DISTINCT FROM EXCLUDED.lastmod
                 THEN EXCLUDED.urls_discovered
               ELSE 0
             END,
             last_fetched_at = now(), updated_at = now(), last_error = NULL`,
      [
        domain,
        sitemap.url,
        sitemap.status >= 200 && sitemap.status < 300 ? "active" : "failed",
        validLastmod(sitemap.lastmod),
        sitemap.urlsDiscovered,
      ],
    );
  }
}
