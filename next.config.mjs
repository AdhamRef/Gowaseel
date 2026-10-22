/** @type {import('next').NextConfig} */

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
]

const nextConfig = {
  // Isolated builds (e.g. the Phase 7 E2E environment) use their own output dir so they never
  // collide with a running `next dev` in .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Lint and type errors are enforced by `npm run lint` / `npm run typecheck` in CI.
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Types are enforced by the chunked `npm run typecheck`; isolated E2E/perf builds skip the
    // duplicate check (it exhausts memory on small machines).
    ignoreBuildErrors: process.env.NEXT_SKIP_TYPECHECK === "1",
  },
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  experimental: {
    // Keeps peak build memory low (helps small CI runners / constrained machines).
    webpackMemoryOptimizations: true,
    cpus: 1,
  },
  serverExternalPackages: ["exceljs", "bullmq", "ioredis", "pino"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  async redirects() {
    // The business story now lives on the homepage (conversion plan, Phase 2).
    return [{ source: "/for-business", destination: "/", permanent: true }]
  },
}

export default nextConfig
