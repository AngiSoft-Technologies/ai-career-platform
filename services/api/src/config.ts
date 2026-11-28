import { resolve } from "node:path";
import "./ambient-types.js";
import dotenv from "dotenv";
import { z } from "zod";

const repositoryRoot = resolve(process.cwd(), "../..");
dotenv.config({ path: resolve(repositoryRoot, ".env.local") });
dotenv.config({ path: resolve(repositoryRoot, ".env") });
dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8088),
  API_URL: z.string().default("http://localhost:8088"),
  WEB_ORIGIN: z
    .string()
    .default(
      "https://mboqara.angisoft.co.ke,https://mboqara.vercel.app,http://localhost:3000,http://localhost:3003,http://localhost:3100",
    ),
  DATABASE_URL: z
    .string()
    .default("postgresql://mboqara:mboqara@localhost:5432/mboqara"),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  DIRECT_DATABASE_URL: z.string().optional(),
  /**
   * Server-side statement timeout for every query (ms). Zero means "no
   * limit" in Postgres, which is how a single blocked query holds a worker
   * slot forever. Generous enough not to fail a legitimate heavy query —
   * the job deadline is the outer bound.
   */
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
  /** Server-side lock wait timeout (ms). */
  DB_LOCK_TIMEOUT_MS: z.coerce.number().int().positive().default(20_000),
  /** Client-side query timeout (ms): the backstop for a dead socket. */
  DB_QUERY_TIMEOUT_MS: z.coerce.number().int().positive().default(130_000),
  /** How long a session may sit idle inside a transaction (ms). */
  DB_IDLE_IN_TRANSACTION_MS: z.coerce.number().int().positive().default(120_000),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: z.string().default("uploads"),
  /**
   * Key prefix inside the shared bucket. The bucket hosts several projects,
   * so every object this API writes lives under `mboqara/`.
   */
  S3_KEY_PREFIX: z.string().default("mboqara"),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .string()
    .optional()
    .transform((value) => value !== "false"),
  AWS_ENDPOINT_URL_S3: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  GOOGLE_WEB_CLIENT_ID: z.string().optional(),
  /**
   * Secret for the web OAuth client the API uses in the Google
   * authorization-code flow. Server-side only — it must never reach a
   * client bundle.
   */
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CLIENT_SECRET_PRODUCTION: z.string().optional(),
  /**
   * Where the API may send the browser once a social sign-in completes.
   * Comma separated. Entries are exact origins (web) or app schemes such as
   * `mboqara://auth/callback` (mobile).
   */
  AUTH_OAUTH_REDIRECT_ALLOWLIST: z.string().default(""),
  NEON_REALTIME_URL: z.string().optional(),
  INVITE_SERVICE_EMAIL: z.string().email().optional(),
  INVITE_SERVICE_PASSWORD: z.string().optional(),
  INVITE_BASE_URL: z.string().url().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  MATCHING_GRPC_URL: z.string().optional(),
  DEMO_USER_ID: z
    .string()
    .uuid()
    .default("00000000-0000-0000-0000-000000000001"),
  JWT_SECRET: z.string().default("mboqara-development-secret"),
  AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(900),
  AUTH_REFRESH_TOKEN_TTL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(31_536_000),
  /**
   * How long a session may go without a step-up verification. Interactive
   * sign-ins stamp `users.last_verified_at`; once it is older than this the
   * API answers account routes with VERIFICATION_REQUIRED until the user
   * proves one of their enrolled methods again.
   */
  AUTH_STEP_UP_INTERVAL_SECONDS: z.coerce
    .number()
    .int()
    .positive()
    .default(2_592_000),
  DEMO_MODE: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default("gpt-4.1-mini"),
  AI_BASE_URL: z.string().url().optional(),
  AI_API_KEY: z.string().optional(),
  AI_PROVIDER: z
    .enum([
      "auto",
      "nvidia",
      "gemini",
      "google",
      "openrouter",
      "openai",
      "custom",
    ])
    .default("auto"),
  AI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  NVIDIA_API_KEY: z.string().optional(),
  /**
   * The same key, under the name it is actually deployed as. Both spellings
   * are accepted so the provider works without renaming a live secret.
   */
  NVIDIA_AI_API_KEY: z.string().optional(),
  NVIDIA_BASE_URL: z
    .string()
    .url()
    .default("https://integrate.api.nvidia.com/v1"),
  /**
   * A *non-reasoning* model. Reasoning models (Nemotron Super, Nemotron
   * Lightning, Kimi, GLM) answer with `content: null` and put the whole
   * answer in `reasoning_content`, which every caller that reads
   * `message.content` would see as an empty response.
   */
  NVIDIA_MODEL: z.string().default("nvidia/nemotron-3.5-bolt-e4b"),
  NVIDIA_EMBEDDING_MODEL: z
    .string()
    .default("nvidia/nemotron-3.5-embed-1b"),

  /** Google's OpenAI-compatible dialect; Flash models have a free tier. */
  GEMINI_API_KEY: z.string().optional(),
  GOOGLE_GEMINI_API_KEY: z.string().optional(),
  GOOGLE_API_KEY: z.string().optional(),
  GEMINI_BASE_URL: z
    .string()
    .url()
    .default("https://generativelanguage.googleapis.com/v1beta/openai"),
  GEMINI_MODEL: z.string().default("gemini-3-flash-preview"),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-2-preview"),

  /** OpenRouter is OpenAI-compatible; `:free` models cost nothing. */
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_BASE_URL: z.string().url().default("https://openrouter.ai/api/v1"),
  OPENROUTER_MODEL: z.string().default("meta-llama/llama-3.3-70b-instruct:free"),
  /** Optional: OpenRouter embeddings are paid unless the operator opts in. */
  OPENROUTER_EMBEDDING_MODEL: z.string().optional(),

  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  JOB_SOURCE_FETCH_LIMIT: z.coerce.number().int().positive().default(100),

  // n8n Configuration
  N8N_WEBHOOK_URL: z.string().url().optional(),
  N8N_API_URL: z.string().url().optional(),
  N8N_API_KEY: z.string().optional(),
  N8N_WEBHOOK_SECRET: z.string().optional(),

  // Web discovery (self-hosted, no vendor keys)
  SEARXNG_ENDPOINTS: z.string().optional(),
  EGRESS_NODES: z.string().optional(),
  EGRESS_TOKEN: z.string().optional(),
  FREE_PROXY_ENABLED: z.string().optional(),
  ROBOTS_TXT_ENFORCED: z.string().optional(),
  CRAWL_DELAY_MS: z.coerce.number().int().min(0).default(900),

  // Discovery pipeline hardening
  /** Prompt-injection guard for untrusted page content. "false" disables. */
  INJECTION_GUARD_ENABLED: z.string().optional(),
  /** Hard USD ceiling for a single AI pipeline; 0/absent = unlimited. */
  AI_COST_LIMIT_USD: z.coerce.number().nonnegative().optional(),
  /** Concurrency lease TTL for long-running discovery work (ms). */
  DISCOVERY_SEMAPHORE_TTL_MS: z.coerce.number().int().positive().default(30_000),
  /** Blocking wait before proceeding uncapped (ms). */
  DISCOVERY_SEMAPHORE_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  /** Fleet-wide cap on concurrent page fetches during a crawl. */
  DISCOVERY_CRAWL_CONCURRENCY: z.coerce.number().int().positive().default(8),
  /** Daily cap on index/search vertical calls per subject; 0 disables. */
  DISCOVERY_DAILY_QUOTA: z.coerce.number().int().nonnegative().default(1_000),
  /** Windowed negative-cache TTL for the discovery index (ms); 0 disables. */
  INDEX_NEGATIVE_TTL_MS: z.coerce.number().int().nonnegative().default(900_000),

  // Outbound webhooks
  /** "false" stops all delivery (endpoints and queue are left intact). */
  WEBHOOK_DELIVERY_ENABLED: z.string().optional(),
  /** Per-attempt HTTP timeout for a webhook POST (ms). */
  WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  /** Consecutive failures before an endpoint is paused. */
  WEBHOOK_PAUSE_AFTER_FAILURES: z.coerce.number().int().positive().default(8),
  /** How long a paused endpoint stays paused (ms). */
  WEBHOOK_PAUSE_MS: z.coerce.number().int().positive().default(15 * 60_000),
  /** How many deliveries one dispatch pass claims. */
  WEBHOOK_BATCH_SIZE: z.coerce.number().int().positive().default(20),

  // LinkedIn OAuth
  LINKEDIN_CLIENT_ID: z.string().optional(),
  LINKEDIN_CLIENT_SECRET: z.string().optional(),
  LINKEDIN_REDIRECT_URI: z.string().url().optional(),
});

const parsed = schema.parse(process.env);

export const config = {
  ...parsed,
  /** Either spelling of the NVIDIA key enables the provider. */
  NVIDIA_API_KEY: parsed.NVIDIA_API_KEY ?? parsed.NVIDIA_AI_API_KEY,
  WEB_ORIGINS: parsed.WEB_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0),
  DEMO_MODE:
    parsed.DEMO_MODE === undefined
      ? parsed.NODE_ENV !== "production"
      : parsed.DEMO_MODE !== "false",
  GOOGLE_CLIENT_SECRET:
    parsed.NODE_ENV === "production" && parsed.GOOGLE_CLIENT_SECRET_PRODUCTION
      ? parsed.GOOGLE_CLIENT_SECRET_PRODUCTION
      : parsed.GOOGLE_CLIENT_SECRET,
};
