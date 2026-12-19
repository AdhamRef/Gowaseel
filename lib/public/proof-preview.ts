/**
 * Preview mode for the landing social proof: placeholder founder, reviews,
 * partners and contact details (content/social-proof-mocks.ts) so the owner
 * can see the design before real ones exist. It is ON only in local
 * development, on Vercel preview deployments, or with ?proof=preview — never
 * for a normal visitor of the live site. Placeholders are always labelled.
 */
export function isProofPreview(param: string | string[] | undefined | null, env: { NODE_ENV?: string; VERCEL_ENV?: string } = process.env): boolean {
  if (env.NODE_ENV === "development" || env.VERCEL_ENV === "preview") return true
  const v = Array.isArray(param) ? param[0] : param
  return v === "preview"
}
