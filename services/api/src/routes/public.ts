import { Router } from "express";
import { z } from "zod";
import { query } from "../db/pool.js";
import {
  countOpportunities,
  getPublicOpportunity,
  opportunityFeedClauses,
  opportunitySelect,
  type OpportunityFilters,
  type OpportunityRow,
} from "../services/opportunities.js";

export const publicRouter = Router();

// Debug endpoint to diagnose edge/proxy routing issues
publicRouter.get("/debug", async (_request, response) => {
  response.json({
    message: "Public debug endpoint works",
    timestamp: new Date().toISOString(),
    headers: {
      "x-vercel-id": _request.headers["x-vercel-id"],
      "x-vercel-forwarded-for": _request.headers["x-vercel-forwarded-for"],
      "x-forwarded-for": _request.headers["x-forwarded-for"],
      "x-forwarded-proto": _request.headers["x-forwarded-proto"],
    },
  });
});

const COHORT_CAP = Number(process.env.COHORT_CAP ?? 500);
const CONTACT_WINDOW_MS = 60 * 60 * 1000;
const CONTACT_LIMIT = 5;

const contactAttempts = new Map<string, { count: number; resetAt: number }>();

function allowContact(key: string): boolean {
  const now = Date.now();
  const entry = contactAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    contactAttempts.set(key, { count: 1, resetAt: now + CONTACT_WINDOW_MS });
    return true;
  }
  if (entry.count >= CONTACT_LIMIT) return false;
  entry.count += 1;
  return true;
}

let cohortCache: { value: unknown; expiresAt: number } | null = null;

publicRouter.get("/cohort", async (_request, response, next) => {
  try {
    if (cohortCache && cohortCache.expiresAt > Date.now()) {
      response.json(cohortCache.value);
      return;
    }

    const result = await query<{ taken: string }>(
      `SELECT count(*)::text AS taken FROM users`,
    );
    const taken = Number(result.rows[0]?.taken ?? 0);
    const value = {
      cap: COHORT_CAP,
      taken,
      remaining: Math.max(0, COHORT_CAP - taken),
      closed: taken >= COHORT_CAP,
      generatedAt: new Date().toISOString(),
    };

    cohortCache = { value, expiresAt: Date.now() + 30_000 };
    response.setHeader("Cache-Control", "public, max-age=30");
    response.json(value);
  } catch (error) {
    next(error);
  }
});

interface FeaturedRow {
  id: string;
  title: string;
  company: string;
  country: string;
  city: string;
  work_mode: string;
  seniority: string;
  platform: string;
  posted_at: string;
  expires_at: string | null;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
  risk_score: number | null;
}

/**
 * Africa-first country list. Kenya is the home market, so it sorts ahead of
 * everything else; the rest of Africa is next; everywhere else follows.
 */
const AFRICA_COUNTRIES = [
  "Kenya",
  "Nigeria",
  "Ghana",
  "Uganda",
  "Tanzania",
  "Rwanda",
  "Ethiopia",
  "Egypt",
  "Morocco",
  "Senegal",
  "Cameroon",
  "Zambia",
  "Zimbabwe",
  "Ivory Coast",
  "Côte d'Ivoire",
  "South Africa",
  "Botswana",
  "Namibia",
  "Mozambique",
  "Angola",
  "Tunisia",
  "Algeria",
  "Mali",
  "Burkina Faso",
  "Benin",
  "Togo",
  "Sierra Leone",
  "Liberia",
  "Gambia",
  "Guinea",
  "Somalia",
  "Sudan",
  "South Sudan",
  "Malawi",
  "Burundi",
  "Djibouti",
  "Mauritius",
];

const FEATURED_LIMIT = Number(process.env.FEATURED_LIMIT ?? 300);

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const featuredQuerySchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().trim().max(120).optional()),
  country: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(1).max(100).optional(),
  ),
  workMode: z.preprocess(
    emptyToUndefined,
    z.enum(["onsite", "hybrid", "remote"]).optional(),
  ),
  employmentType: z.preprocess(
    emptyToUndefined,
    z.enum([
      "full_time",
      "part_time",
      "contract",
      "internship",
      "trainee",
      "industrial_attachment",
      "freelance",
    ]).optional(),
  ),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
}).refine(({ page, pageSize }) => (page - 1) * pageSize <= 1_000_000, {
  message: "The requested page is too deep",
  path: ["page"],
});

let featuredCache: { value: unknown; expiresAt: number } | null = null;
const featuredCatalogCache = new Map<
  string,
  { value: unknown; expiresAt: number }
>();

publicRouter.get("/featured", async (request, response, next) => {
  try {
    const hasCatalogQuery = [
      "q",
      "country",
      "workMode",
      "employmentType",
      "page",
      "pageSize",
    ].some((key) => request.query[key] !== undefined);

    if (hasCatalogQuery) {
      const parsed = featuredQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        response.status(400).json({
          error: "Invalid opportunity filters",
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const { q, country, workMode, employmentType, page, pageSize } =
        parsed.data;
      const filters: OpportunityFilters = {
        q: q || undefined,
        country,
        workMode,
        employmentType,
        publicOnly: true,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      };
      const cacheKey = JSON.stringify({
        q,
        country,
        workMode,
        employmentType,
        page,
        pageSize,
      });
      const cached = featuredCatalogCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        response.setHeader("Cache-Control", "public, max-age=30");
        response.json(cached.value);
        return;
      }

      const { clauses, values } = opportunityFeedClauses(filters);
      const africaCountriesIndex = values.length + 1;
      const limitIndex = values.length + 2;
      const offsetIndex = values.length + 3;
      const [result, total] = await Promise.all([
        query<OpportunityRow>(
          `${opportunitySelect}
           WHERE ${clauses.join(" AND ")}
           GROUP BY o.id, c.id
           ORDER BY
             CASE
               WHEN o.country = 'Kenya' THEN 0
               WHEN o.country = ANY($${africaCountriesIndex}::text[]) THEN 1
               ELSE 2
             END ASC,
             o.posted_at DESC
           LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
          [...values, AFRICA_COUNTRIES, pageSize, (page - 1) * pageSize],
        ),
        countOpportunities(filters),
      ]);

      const value = {
        jobs: result.rows.map((row) => ({
          id: row.id,
          title: row.title,
          company: row.company_name,
          country: row.country,
          city: row.city,
          workMode: row.work_mode,
          seniority: row.seniority,
          employmentType: row.employment_type,
          platform: row.platform,
          postedAt: row.posted_at,
          expiresAt: row.expires_at,
          salaryMin: row.salary_min,
          salaryMax: row.salary_max,
          currency: row.currency,
          riskScore:
            row.risk_score === null ? null : Number(row.risk_score),
          kenyaEligible: row.country === "Kenya",
        })),
        total,
        page,
        pageSize,
        generatedAt: new Date().toISOString(),
      };

      if (featuredCatalogCache.size >= 100) {
        const oldestKey = featuredCatalogCache.keys().next().value;
        if (oldestKey) featuredCatalogCache.delete(oldestKey);
      }
      featuredCatalogCache.set(cacheKey, {
        value,
        expiresAt: Date.now() + 30_000,
      });
      response.setHeader("Cache-Control", "public, max-age=30");
      response.json(value);
      return;
    }

    if (featuredCache && featuredCache.expiresAt > Date.now()) {
      response.json(featuredCache.value);
      return;
    }

    // Live from the database:
    //  - hide anything whose application deadline has passed
    //  - order Kenya first, then Africa, then the rest — newest first inside
    //    each band so recently added roles always lead
    const result = await query<FeaturedRow & { kenya_eligible: boolean }>(
      `SELECT o.id, o.title, c.name AS company, o.country, o.city, o.work_mode,
              o.seniority, o.platform, o.posted_at, o.expires_at, o.salary_min, o.salary_max,
              o.currency, o.risk_score,
              (o.country = 'Kenya') AS kenya_eligible
         FROM opportunities o
         JOIN companies c ON c.id = o.company_id
        WHERE o.status = 'active'
          AND (o.expires_at IS NULL OR o.expires_at > now())
        ORDER BY
          CASE
            WHEN o.country = 'Kenya' THEN 0
            WHEN o.country = ANY($1::text[]) THEN 1
            ELSE 2
          END ASC,
          o.posted_at DESC
        LIMIT $2`,
      [AFRICA_COUNTRIES, FEATURED_LIMIT],
    );

    const value = {
      jobs: result.rows.map((row) => ({
        id: row.id,
        title: row.title,
        company: row.company,
        country: row.country,
        city: row.city,
        workMode: row.work_mode,
        seniority: row.seniority,
        platform: row.platform,
        postedAt: row.posted_at,
        expiresAt: row.expires_at,
        salaryMin: row.salary_min,
        salaryMax: row.salary_max,
        currency: row.currency,
        riskScore: row.risk_score,
        kenyaEligible: row.kenya_eligible === true,
      })),
      generatedAt: new Date().toISOString(),
    };

    featuredCache = { value, expiresAt: Date.now() + 60_000 };
    response.setHeader("Cache-Control", "public, max-age=60");
    response.json(value);
  } catch (error) {
    next(error);
  }
});

/**
 * Public detail for one live role. Anonymous visitors can read the role
 * before they decide to create an account; the source apply URL is omitted so
 * Apply remains a deliberate, authenticated action.
 */
publicRouter.get("/opportunities/:id", async (request, response, next) => {
  try {
    const id = String(request.params.id ?? "").trim();
    const opportunity = await getPublicOpportunity(id);
    if (!opportunity) {
      response.status(404).json({
        error: "That opportunity is no longer available",
        code: "OPPORTUNITY_NOT_FOUND",
      });
      return;
    }

    response.setHeader(
      "Cache-Control",
      "public, max-age=60, stale-while-revalidate=300",
    );
    response.json({ opportunity });
  } catch (error) {
    next(error);
  }
});

interface ContactBody {
  name?: unknown;
  email?: unknown;
  topic?: unknown;
  message?: unknown;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

publicRouter.post("/contact", async (request, response, next) => {
  try {
    const body = request.body as ContactBody;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 40) : "general";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (name.length < 2 || name.length > 120) {
      response.status(400).json({ error: "Please tell us your name", code: "INVALID_NAME" });
      return;
    }
    if (!emailPattern.test(email) || email.length > 254) {
      response.status(400).json({ error: "That email address looks incomplete", code: "INVALID_EMAIL" });
      return;
    }
    if (message.length < 10 || message.length > 4000) {
      response.status(400).json({
        error: "Give us a little more detail (10 to 4000 characters)",
        code: "INVALID_MESSAGE",
      });
      return;
    }

    const key = request.ip ?? "unknown";
    if (!allowContact(key)) {
      response.status(429).json({
        error: "You have sent several messages. Please try again later.",
        code: "RATE_LIMITED",
      });
      return;
    }

    await query(
      `INSERT INTO contact_messages (name, email, topic, message, source)
       VALUES ($1, $2, $3, $4, 'website')`,
      [name, email, topic, message],
    );

    response.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
});
