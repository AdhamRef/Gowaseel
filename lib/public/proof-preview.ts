/**
 * Preview mode for the landing social proof: placeholder founder, reviews,
 * partners and contact details (content/social-proof-mocks.ts) so the owner
 * can see the design before real ones exist. It is ON only in local
 * development, on Vercel preview deployments, or — on production — with
 * ?proof=preview for a signed-in ADMIN. A shared ?proof=preview link never
 * shows samples to a normal visitor of the live site. Placeholders are always labelled.
 */
type Env = { NODE_ENV?: string; VERCEL_ENV?: string }

/** Dev server or a Vercel preview deployment: samples on for everyone. */
export function isPreviewEnvironment(env: Env = process.env): boolean {
  return env.NODE_ENV === "development" || env.VERCEL_ENV === "preview"
}

/** The visitor asked for preview mode with ?proof=preview. */
export function proofPreviewRequested(param: string | string[] | undefined | null): boolean {
  const v = Array.isArray(param) ? param[0] : param
  return v === "preview"
}

export function isProofPreview(
  param: string | string[] | undefined | null,
  env: Env = process.env,
  viewer: { isAdmin?: boolean } = {},
): boolean {
  if (isPreviewEnvironment(env)) return true
  return proofPreviewRequested(param) && viewer.isAdmin === true
}
