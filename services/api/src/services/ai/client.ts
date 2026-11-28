import { createHash } from "node:crypto";

import { config } from "../../config.js";
import { logger } from "../../logger.js";

export type EmbeddingMode = "query" | "passage";

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ChatContentPart[];
}

export type AiProviderName =
  | "nvidia"
  | "gemini"
  | "openrouter"
  | "openai"
  | "custom";

export interface AiProvider {
  name: AiProviderName;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  /** Empty string means chat-only: the provider is never used for embeddings. */
  embeddingModel: string;
  embeddingMode: EmbeddingMode;
  headers?: Record<string, string>;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI_NOT_CONFIGURED");
    this.name = "AiNotConfiguredError";
  }
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AiRequestError";
  }
}

/** Non-secret identifier so operators can confirm which credential is active. */
function credentialFingerprint(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 12);
}

export function normaliseBaseUrl(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function nvidiaProvider(): AiProvider | null {
  if (!config.NVIDIA_API_KEY) return null;
  return {
    name: "nvidia",
    baseUrl: normaliseBaseUrl(config.NVIDIA_BASE_URL),
    apiKey: config.NVIDIA_API_KEY,
    chatModel: config.NVIDIA_MODEL,
    embeddingModel: config.NVIDIA_EMBEDDING_MODEL,
    embeddingMode: "passage",
  };
}

/**
 * Google's OpenAI-compatible dialect. Flash is the free-tier chat model and
 * Gemini Embedding 2 is free to use, so this is the second fallback after
 * NVIDIA and never costs money.
 */
function geminiProvider(): AiProvider | null {
  const apiKey =
    config.GEMINI_API_KEY ??
    config.GOOGLE_GEMINI_API_KEY ??
    config.GOOGLE_API_KEY;
  if (!apiKey) return null;
  return {
    name: "gemini",
    baseUrl: normaliseBaseUrl(config.GEMINI_BASE_URL),
    apiKey,
    chatModel: config.GEMINI_MODEL,
    embeddingModel: config.GEMINI_EMBEDDING_MODEL,
    embeddingMode: "passage",
  };
}

/** OpenRouter `:free` models are the third fallback. No embedded default is
 * assumed here: embeddings there are paid unless an operator opts in by
 * setting OPENROUTER_EMBEDDING_MODEL. */
function openRouterProvider(): AiProvider | null {
  if (!config.OPENROUTER_API_KEY) return null;
  return {
    name: "openrouter",
    baseUrl: normaliseBaseUrl(config.OPENROUTER_BASE_URL),
    apiKey: config.OPENROUTER_API_KEY,
    chatModel: config.OPENROUTER_MODEL,
    embeddingModel: config.OPENROUTER_EMBEDDING_MODEL ?? "",
    embeddingMode: "passage",
    headers: {
      "HTTP-Referer": config.WEB_ORIGIN.split(",")[0]?.trim() || "https://mboqara.angisoft.co.ke",
      "X-Title": "MboQara",
    },
  };
}

function openAiProvider(): AiProvider | null {
  if (!config.OPENAI_API_KEY) return null;
  return {
    name: "openai",
    baseUrl: normaliseBaseUrl(
      config.AI_BASE_URL ?? "https://api.openai.com/v1",
    ),
    apiKey: config.OPENAI_API_KEY,
    chatModel: config.AI_MODEL,
    embeddingModel: config.AI_EMBEDDING_MODEL,
    embeddingMode: "passage",
  };
}

function customProvider(): AiProvider | null {
  if (!config.AI_BASE_URL || !config.AI_API_KEY) return null;
  return {
    name: "custom",
    baseUrl: normaliseBaseUrl(config.AI_BASE_URL),
    apiKey: config.AI_API_KEY,
    chatModel: config.AI_MODEL,
    embeddingModel: config.AI_EMBEDDING_MODEL,
    embeddingMode: "passage",
  };
}

export function getAiProviders(): AiProvider[] {
  const candidates = [
    nvidiaProvider(),
    geminiProvider(),
    openRouterProvider(),
    openAiProvider(),
    customProvider(),
  ].filter((provider): provider is AiProvider => provider !== null);

  switch (config.AI_PROVIDER) {
    case "nvidia":
      return candidates.filter((provider) => provider.name === "nvidia");
    case "gemini":
    case "google":
      return candidates.filter((provider) => provider.name === "gemini");
    case "openrouter":
      return candidates.filter((provider) => provider.name === "openrouter");
    case "openai":
      return candidates.filter((provider) => provider.name === "openai");
    case "custom":
      return candidates.filter((provider) => provider.name === "custom");
    default:
      return candidates;
  }
}

/** Embeddings skip chat-only providers (OpenRouter by default). */
export function getEmbeddingProviders(): AiProvider[] {
  return getAiProviders().filter((provider) => provider.embeddingModel.length > 0);
}

export function getAiProvider(): AiProvider | null {
  return getAiProviders()[0] ?? null;
}

export function getEmbeddingProvider(): AiProvider | null {
  return getEmbeddingProviders()[0] ?? null;
}

export function requireAiProvider(): AiProvider {
  const provider = getAiProvider();
  if (!provider) throw new AiNotConfiguredError();
  return provider;
}

export function isAiConfigured(): boolean {
  return getAiProviders().length > 0;
}

/**
 * The chat model the active provider will actually use.
 *
 * Budget reservations must be priced against the model that will answer.
 * Pinning a model name the active provider does not serve (for example
 * asking NVIDIA for `gpt-4.1-mini`) fails with a 404 that reads like a
 * missing model rather than a missing capability.
 */
export function activeChatModel(): string {
  return getAiProvider()?.chatModel ?? config.AI_MODEL;
}

/** The embedding model the active embedding provider will actually use. */
export function activeEmbeddingModel(): string {
  return getEmbeddingProvider()?.embeddingModel ?? config.AI_EMBEDDING_MODEL;
}

const AI_REQUEST_ATTEMPTS = 4;
const RETRYABLE_AI_STATUS = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Respect the provider's `Retry-After` when it sends one; otherwise use short
 * exponential backoff with jitter so concurrent preparations do not retry in
 * lockstep. The wait is capped because a Function must finish its response.
 */
function aiRetryDelay(response: Response, attempt: number): number {
  const header = response.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) {
      return Math.min(Math.max(seconds * 1000, 250), 5000);
    }
    const at = Date.parse(header);
    if (!Number.isNaN(at)) {
      return Math.min(Math.max(at - Date.now(), 250), 5000);
    }
  }
  return Math.min(500 * 2 ** (attempt - 1), 4000) + Math.random() * 250;
}

async function aiRequest(
  provider: AiProvider,
  path: string,
  body: unknown,
): Promise<unknown> {
  const payload = JSON.stringify(body);

  for (let attempt = 1; attempt <= AI_REQUEST_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(`${provider.baseUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${provider.apiKey}`,
          ...(provider.headers ?? {}),
        },
        body: payload,
        signal: AbortSignal.timeout(config.AI_TIMEOUT_MS),
      });
    } catch (error) {
      throw new AiRequestError(
        error instanceof Error ? error.message : "AI_REQUEST_FAILED",
      );
    }

    if (response.ok) {
      return (await response.json()) as unknown;
    }

    const detail = await response.text().catch(() => "");
    if (
      !RETRYABLE_AI_STATUS.has(response.status) ||
      attempt === AI_REQUEST_ATTEMPTS
    ) {
      throw new AiRequestError(
        `AI_UPSTREAM_${response.status}: ${detail.slice(0, 200)}`,
        response.status,
      );
    }

    const waitMs = aiRetryDelay(response, attempt);
    logger.warn(
      {
        provider: provider.name,
        credential: credentialFingerprint(provider.apiKey),
        path,
        status: response.status,
        attempt,
        waitMs,
      },
      "AI provider throttled or temporarily unavailable; retrying",
    );
    await sleep(waitMs);
  }

  throw new AiRequestError("AI_REQUEST_FAILED");
}

export interface AiChatResult {
  text: string;
  /** Token counts reported by the provider, when it reports them. */
  promptTokens: number;
  completionTokens: number;
  /** The model that actually answered (may differ from the requested one). */
  model: string;
  provider: AiProviderName;
}

interface ChatMessageShape {
  content?: string | null;
  reasoning_content?: string | null;
}

/**
 * One chat request. `extra` carries provider-specific body fields.
 */
async function requestChat(
  provider: AiProvider,
  model: string,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number },
  extra?: Record<string, unknown>,
): Promise<unknown> {
  return aiRequest(provider, "/chat/completions", {
    model,
    messages,
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 900,
    ...(extra ?? {}),
  });
}

/**
 * Chat completion with the provider's usage figures.
 *
 * `aiChat` only needs the text, but anything that meters spend needs the
 * token counts: estimating them from character counts is good enough to
 * reserve a budget and bad enough to settle one. So the detailed variant
 * exists, and `aiChat` is a thin wrapper over it.
 */
export async function aiChatDetailed(
  messages: ChatMessage[],
  options: { model?: string; temperature?: number; maxTokens?: number } = {},
): Promise<AiChatResult> {
  const providers = getAiProviders();
  if (providers.length === 0) throw new AiNotConfiguredError();

  let lastError: unknown;
  for (const provider of providers) {
    try {
      const requestedModel = options.model ?? provider.chatModel;
      let payload = await requestChat(provider, requestedModel, messages, options);

      const choices = (payload as {
        choices?: Array<{ message?: ChatMessageShape }>;
      }).choices;
      const message = choices?.[0]?.message;
      let content = message?.content;

      if (!content && message?.reasoning_content) {
        // A reasoning model that spent its whole token budget thinking
        // answers with `content: null` and puts the answer in
        // `reasoning_content`. Ask the same model again with thinking
        // turned off: the work is identical, only the model stops burning
        // the budget before it answers.
        payload = await requestChat(
          provider,
          requestedModel,
          messages,
          options,
          provider.name === "nvidia"
            ? {
                chat_template_kwargs: {
                  enable_thinking: false,
                  force_nonempty_content: true,
                },
              }
            : undefined,
        );
        const retried = (payload as {
          choices?: Array<{ message?: ChatMessageShape }>;
        }).choices;
        content = retried?.[0]?.message?.content;
      }

      if (!content) throw new AiRequestError("AI_EMPTY_RESPONSE");

      const usage = (payload as {
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      }).usage;

      return {
        text: content.trim(),
        promptTokens: Number(usage?.prompt_tokens ?? 0),
        completionTokens: Number(usage?.completion_tokens ?? 0),
        model: String(
          (payload as { model?: string }).model ?? requestedModel,
        ),
        provider: provider.name,
      };
    } catch (error) {
      lastError = error;
      logger.warn(
        {
          provider: provider.name,
          credential: credentialFingerprint(provider.apiKey),
          model: options.model ?? provider.chatModel,
          error: error instanceof Error ? error.message : String(error),
        },
        "AI chat provider failed; trying the next configured provider",
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AiRequestError("AI_REQUEST_FAILED");
}

export async function aiChat(
  messages: ChatMessage[],
  options: { model?: string; temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const result = await aiChatDetailed(messages, options);
  return result.text;
}

export async function aiEmbed(
  texts: string[],
  mode: EmbeddingMode = "query",
): Promise<number[][]> {
  const { vectors } = await aiEmbedWithProvider(texts, mode);
  return vectors;
}

/**
 * Embeds one batch with one provider.
 *
 * A provider can reject a *multi-input* batch while accepting single
 * inputs — some embedding deployments fail a batch with a bare
 * `service inference failed`. The work is the same either way, only the
 * request shape changes, so a failed batch is retried one text at a time
 * before the provider is given up on.
 */
async function embedBatchWithProvider(
  provider: AiProvider,
  texts: string[],
  mode: EmbeddingMode,
): Promise<number[][]> {
  const body: Record<string, unknown> = {
    model: provider.embeddingModel,
    input: texts,
  };

  if (provider.name === "nvidia") {
    body.input_type = mode;
    body.truncate = "END";
    body.encoding_format = "float";
  }

  try {
    const payload = await aiRequest(provider, "/embeddings", body);
    const data = (payload as { data?: Array<{ embedding?: number[] }> }).data;
    if (!data?.length) throw new AiRequestError("AI_EMPTY_EMBEDDINGS");
    return data.map((item) => item.embedding ?? []);
  } catch (error) {
    if (texts.length <= 1) throw error;
    logger.debug(
      { error, provider: provider.name, count: texts.length },
      "Embedding batch failed; retrying one text at a time",
    );
    const vectors: number[][] = [];
    for (const text of texts) {
      const single = await embedBatchWithProvider(provider, [text], mode);
      vectors.push(single[0] ?? []);
    }
    return vectors;
  }
}

export async function aiEmbedWithProvider(
  texts: string[],
  mode: EmbeddingMode = "query",
): Promise<{ provider: AiProvider; vectors: number[][] }> {
  const providers = getEmbeddingProviders();
  if (providers.length === 0) throw new AiNotConfiguredError();

  let lastError: unknown;
  for (const provider of providers) {
    try {
      const vectors = await embedBatchWithProvider(provider, texts, mode);
      return { provider, vectors };
    } catch (error) {
      lastError = error;
      logger.warn(
        {
          provider: provider.name,
          credential: credentialFingerprint(provider.apiKey),
          model: provider.embeddingModel,
          error: error instanceof Error ? error.message : String(error),
        },
        "AI embedding provider failed; trying the next configured provider",
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AiRequestError("AI_REQUEST_FAILED");
}
