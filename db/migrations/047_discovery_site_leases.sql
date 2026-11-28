-- 047 — make career-site work safely claimable by concurrent discovery workers.
-- Migration 044 added crawl state but did not give workers an atomic lease.
ALTER TABLE discovery_platform_targets
  ADD COLUMN IF NOT EXISTS lease_token uuid,
  ADD COLUMN IF NOT EXISTS lease_until timestamptz,
  ADD COLUMN IF NOT EXISTS consecutive_failures integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_error text;

CREATE INDEX IF NOT EXISTS discovery_platform_targets_claim_idx
  ON discovery_platform_targets (priority DESC, next_allowed_at ASC NULLS FIRST, last_seen ASC NULLS FIRST)
  WHERE enabled = true;

CREATE INDEX IF NOT EXISTS discovery_platform_targets_lease_idx
  ON discovery_platform_targets (lease_until)
  WHERE lease_until IS NOT NULL;

-- One active lease per host, even when several career URLs share that host.
CREATE TABLE IF NOT EXISTS discovery_domain_leases (
  domain text PRIMARY KEY REFERENCES discovery_known_sources(domain) ON DELETE CASCADE,
  lease_token uuid NOT NULL,
  lease_until timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS discovery_domain_leases_expiry_idx
  ON discovery_domain_leases (lease_until);
