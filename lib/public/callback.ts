/** Only same-origin relative paths are accepted (open-redirect protection). */
export function safeCallbackPath(raw: string | string[] | null | undefined, fallback = "/dashboard"): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback
  return v
}

/** Build an auth redirect target, forwarding a safe same-origin callbackUrl only. */
export function authRedirectTarget(base: "/auth/signin" | "/auth/signup", callbackUrl: string | string[] | undefined) {
  const safe = safeCallbackPath(callbackUrl, "")
  return safe ? `${base}?callbackUrl=${encodeURIComponent(safe)}` : base
}
