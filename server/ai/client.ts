import type { AiConfig } from "../config/defaults"
import { OPPORTUNITY_JSON_SCHEMA } from "./schema"

/**
 * Minimal OpenAI Chat Completions client (structured outputs) over fetch —
 * no SDK dependency. The key is read from OPENAI_API_KEY on the server only.
 */

export type AiErrorKind = "NOT_CONFIGURED" | "AUTH" | "RATE_LIMIT" | "SERVER" | "TIMEOUT" | "NETWORK" | "BAD_OUTPUT" | "REFUSAL" | "BAD_REQUEST"

export class AiError extends Error {
  constructor(readonly kind: AiErrorKind, message: string) {
    super(message)
    this.name = "AiError"
  }
  /** Worth retrying the same request. */
  get retryable() {
    return this.kind === "RATE_LIMIT" || this.kind === "SERVER" || this.kind === "TIMEOUT" || this.kind === "NETWORK"
  }
  /** Further calls in this campaign would fail the same way. */
  get fatal() {
    return this.kind === "NOT_CONFIGURED" || this.kind === "AUTH" || this.kind === "BAD_REQUEST"
  }
}

export interface AiCallResult {
  json: unknown
  inputTokens: number
  outputTokens: number
  model: string
  latencyMs: number
}

export function aiKeyConfigured() {
  return !!process.env.OPENAI_API_KEY?.trim()
}

export async function callOpportunityModel(args: {
  cfg: AiConfig
  system: string
  user: string
  maxOutputTokens: number
  fetchImpl?: typeof fetch
}): Promise<AiCallResult> {
  return callStructuredModel({ ...args, jsonSchema: OPPORTUNITY_JSON_SCHEMA })
}

/**
 * One structured-output call. `model`/`timeoutMs` override the config for
 * features with their own settings (e.g. audience plans use a small, fast model).
 */
export async function callStructuredModel(args: {
  cfg: AiConfig
  system: string
  user: string
  maxOutputTokens: number
  jsonSchema: { name: string; strict?: boolean; schema: unknown }
  model?: string
  timeoutMs?: number
  fetchImpl?: typeof fetch
}): Promise<AiCallResult> {
  const model = args.model ?? args.cfg.model
  const key = process.env.OPENAI_API_KEY?.trim()
  if (!key) throw new AiError("NOT_CONFIGURED", "OPENAI_API_KEY is not set")
  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), args.timeoutMs ?? args.cfg.timeoutMs)
  let res: Response
  try {
    res = await (args.fetchImpl ?? fetch)(`${args.cfg.apiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: args.system },
          { role: "user", content: args.user },
        ],
        response_format: { type: "json_schema", json_schema: args.jsonSchema },
        max_completion_tokens: args.maxOutputTokens,
      }),
      signal: controller.signal,
    })
  } catch (e) {
    if (controller.signal.aborted) throw new AiError("TIMEOUT", "AI request timed out")
    throw new AiError("NETWORK", e instanceof Error ? e.message : "network error")
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) {
    // Never log the body verbatim: it can echo request content.
    const kind: AiErrorKind = res.status === 401 || res.status === 403 ? "AUTH" : res.status === 429 ? "RATE_LIMIT" : res.status >= 500 ? "SERVER" : "BAD_REQUEST"
    throw new AiError(kind, `AI API HTTP ${res.status}`)
  }
  const body = (await res.json().catch(() => null)) as {
    model?: string
    usage?: { prompt_tokens?: number; completion_tokens?: number }
    choices?: { finish_reason?: string; message?: { content?: string | null; refusal?: string | null } }[]
  } | null
  const choice = body?.choices?.[0]
  const usage = { inputTokens: body?.usage?.prompt_tokens ?? 0, outputTokens: body?.usage?.completion_tokens ?? 0 }
  if (choice?.message?.refusal) throw Object.assign(new AiError("REFUSAL", "model refused"), usage)
  if (choice?.finish_reason === "length") throw Object.assign(new AiError("BAD_OUTPUT", "output truncated (max tokens)"), usage)
  let json: unknown
  try {
    json = JSON.parse(choice?.message?.content ?? "")
  } catch {
    throw Object.assign(new AiError("BAD_OUTPUT", "response was not valid JSON"), usage)
  }
  return { json, ...usage, model: body?.model ?? model, latencyMs: Date.now() - started }
}

export function aiCost(cfg: AiConfig, inputTokens: number, outputTokens: number) {
  const usd = (inputTokens / 1e6) * cfg.inputPricePer1MUsd + (outputTokens / 1e6) * cfg.outputPricePer1MUsd
  return { usd, egp: usd * cfg.usdToEgp }
}
