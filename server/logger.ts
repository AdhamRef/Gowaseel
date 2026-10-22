import pino from "pino"

/**
 * Structured logger. Redacts anything that may carry personal data or secrets
 * (phones, emails, screenshots, tokens). Log ids and codes, not payloads.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info"),
  base: { service: process.env.GOWASEL_SERVICE || (/worker/.test(process.argv[1] ?? "") ? "worker" : "web") },
  redact: {
    paths: [
      "*.password",
      "*.passwordHash",
      "*.apiKey",
      "*.token",
      "*.authorization",
      "*.senderNumber",
      "*.phone",
      "*.phones",
      "*.email",
      "*.screenshot",
      "*.headers.cookie",
      "*.headers.authorization",
      "*.headers['x-api-key']",
    ],
    censor: "[redacted]",
  },
})

export function childLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings)
}
