/**
 * Isolated end-to-end environment (Phase 7) — NEVER touches DATABASE_URL in .env.
 *   npm run e2e:env                       journey mode: `next dev` (own .next-e2e-dev dir)
 *   npm run e2e:build && E2E_MODE=start npm run e2e:env   production build (journey on a small machine, Lighthouse)
 *
 * Starts an in-memory MongoDB replica set, seeds the package catalog, an admin,
 * Vodafone Cash settings, the demo data provider and AI in demo-mock mode
 * (fixture campaigns get labelled template insights — no OpenAI calls), then
 * runs `next start` (from NEXT_DIST_DIR) + the worker against it. When the app
 * answers, it writes E2E_READY_FILE (default .e2e-env.json) with the URL and
 * admin credentials for tests/e2e/journey.spec.ts.
 */
import { spawn, type ChildProcess } from "child_process"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs"
import path from "path"
import bcrypt from "bcryptjs"
import { MongoClient } from "mongodb"
import { MongoMemoryReplSet } from "mongodb-memory-server"
import { Prisma, PrismaClient } from "@prisma/client"

const PORT = Number(process.env.E2E_PORT || 3100)
/** "dev" (journey: demo campaigns charge credits, so the low-balance → payment path is real) or "start" (production build). */
const MODE = process.env.E2E_MODE === "start" ? "start" : "dev"
const DIST = process.env.NEXT_DIST_DIR || (MODE === "start" ? ".next-e2e" : ".next-e2e-dev")
const READY_FILE = path.resolve(process.env.E2E_READY_FILE || ".e2e-env.json")
const ADMIN = { email: "admin@e2e.local", password: "admin-password-123", name: "أدمن الاختبار" }

async function uniqueIndexes(url: string) {
  const client = new MongoClient(url)
  await client.connect()
  const db = client.db()
  for (const model of Prisma.dmmf.datamodel.models) {
    const coll = model.dbName ?? model.name
    const f = (n: string) => model.fields.find((x) => x.name === n)?.dbName ?? (n === "id" ? "_id" : n)
    const specs = [
      ...model.fields.filter((x) => x.isUnique && !x.isId).map((x) => ({ key: { [f(x.name)]: 1 as const }, name: `${x.name}_unique`, unique: true })),
      ...model.uniqueIndexes.map((u) => ({ key: Object.fromEntries(u.fields.map((n) => [f(n), 1 as const])), name: `${u.fields.join("_")}_unique`, unique: true })),
    ]
    await db.createCollection(coll).catch(() => {})
    if (specs.length) await db.collection(coll).createIndexes(specs)
  }
  await client.close()
}

async function waitFor(url: string, timeoutMs: number) {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    try {
      const r = await fetch(url)
      if (r.status < 500) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  throw new Error(`app did not start: ${url}`)
}

async function main() {
  rmSync(READY_FILE, { force: true })
  const dbPath = path.resolve(".mongo-e2e", `run-${Date.now()}`)
  mkdirSync(dbPath, { recursive: true })
  console.log("Starting throwaway MongoDB replica set…")
  const rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ dbPath, launchTimeout: 180_000, args: ["--wiredTigerCacheSizeGB", "0.25"] }] })
  const url = rs.getUri("gowasel_e2e")
  if (!url.startsWith("mongodb://127.0.0.1")) throw new Error("refusing: E2E DB must be local")
  process.env.DATABASE_URL = url
  await uniqueIndexes(url)

  const prisma = new PrismaClient({ datasources: { db: { url } } })
  const { seedCatalog } = await import("../server/seed/catalog")
  await seedCatalog(prisma)
  const admin = await prisma.user.create({
    data: { email: ADMIN.email, name: ADMIN.name, role: "ADMIN", passwordHash: await bcrypt.hash(ADMIN.password, 10), hasCompletedOnboarding: true, primaryIntent: "BUSINESS", accountStatus: "ACTIVE", wallet: { create: {} } },
  })
  const { setConfig } = await import("../server/config/adminConfig")
  const { DEFAULT_AI_CONFIG, DEFAULT_VODAFONE_CASH_CONFIG } = await import("../server/config/defaults")
  const actor = { id: admin.id, role: "ADMIN" }
  await setConfig("payments.vodafoneCash", { ...DEFAULT_VODAFONE_CASH_CONFIG, enabled: true, destinationNumber: "01000000000", recipientName: "حساب الاختبار" }, actor, "e2e")
  await setConfig("ai", { ...DEFAULT_AI_CONFIG, enabled: true, mockForDemo: true, deepResearchEnabled: false }, actor, "e2e")
  await prisma.$disconnect()

  const env = {
    ...process.env,
    DATABASE_URL: url,
    NEXT_DIST_DIR: DIST,
    NEXTAUTH_URL: `http://localhost:${PORT}`,
    APP_URL: `http://localhost:${PORT}`,
    AUTH_SECRET: "e2e-secret-not-for-production",
    NEXTAUTH_SECRET: "e2e-secret-not-for-production",
    STORAGE_DRIVER: "local",
    STORAGE_LOCAL_DIR: ".storage-e2e",
    REDIS_URL: "",
    SOURCE_PROVIDER: "demo",
    // Outside production only (server/providers/routing.ts guards it): demo campaigns reserve and charge
    // credits, so the journey exercises the real shortfall → package → payment → approval path.
    DEMO_PROVIDER_CHARGES_CREDITS: "true",
    // Demo campaigns use mock insights; this placeholder only satisfies the "AI configured" gate.
    OPENAI_API_KEY: "e2e-mock-not-a-real-key",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    META_PIXEL_ID: "",
    META_CAPI_TOKEN: "",
    EMAIL_SERVER_USER: "",
    EMAIL_SERVER_PASSWORD: "",
    WORKER_HEALTH_PORT: String(PORT + 1),
    // The production build runs as NODE_ENV=test: compiled bundles stay production (React, Next),
    // while the runtime env() is non-production so the demo-charge guard above applies. Logs stay on.
    ...(MODE === "start" ? { NODE_ENV: "test" as const, LOG_LEVEL: process.env.LOG_LEVEL || "info" } : {}),
  }
  // `next dev` adds its own dist dir's types to tsconfig.json on startup; put the file back.
  const tsconfig = readFileSync("tsconfig.json", "utf8")
  const restoreTsconfig = () => {
    if (readFileSync("tsconfig.json", "utf8") !== tsconfig) writeFileSync("tsconfig.json", tsconfig)
  }
  const node = process.execPath
  const children: ChildProcess[] = [
    spawn(node, ["node_modules/next/dist/bin/next", MODE, "-p", String(PORT)], { env, stdio: "inherit" }),
    spawn(node, ["node_modules/tsx/dist/cli.mjs", "worker/index.ts"], { env, stdio: "inherit" }),
  ]

  const stop = async () => {
    for (const c of children) c.kill()
    restoreTsconfig()
    rmSync(READY_FILE, { force: true })
    await rs.stop({ doCleanup: true, force: true }).catch(() => {})
    for (const d of [".mongo-e2e", ".storage-e2e"]) {
      try {
        rmSync(d, { recursive: true, force: true })
      } catch {
        // files may stay locked briefly on Windows
      }
    }
    process.exit(0)
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)

  await waitFor(`http://localhost:${PORT}/api/packages`, 600_000)
  restoreTsconfig()
  writeFileSync(READY_FILE, JSON.stringify({ url: `http://localhost:${PORT}`, mode: MODE, admin: { email: ADMIN.email, password: ADMIN.password } }, null, 2))
  console.log(`\nE2E environment ready: http://localhost:${PORT} (ready file: ${READY_FILE})\n`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
