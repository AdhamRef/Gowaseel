/**
 * Local preview with a THROWAWAY database — never touches the DATABASE_URL in .env.
 *   npm run build && npm run preview:local
 * Starts an in-memory MongoDB replica set, seeds the catalog plus a demo user
 * and a demo admin, then runs `next start` and the worker against it.
 * Everything is discarded when you press Ctrl+C.
 */
import { spawn, type ChildProcess } from "child_process"
import { mkdirSync, rmSync } from "fs"
import path from "path"
import bcrypt from "bcryptjs"
import { MongoClient } from "mongodb"
import { MongoMemoryReplSet } from "mongodb-memory-server"
import { Prisma, PrismaClient } from "@prisma/client"

const PORT = Number(process.env.PREVIEW_PORT || 3100)
const USER = { email: "demo@gowasel.local", password: "demo-password-123", name: "مستخدم تجريبي" }
const ADMIN = { email: "admin@gowasel.local", password: "admin-password-123", name: "أدمن تجريبي" }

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

async function main() {
  const dbPath = path.resolve(".mongo-preview", `run-${Date.now()}`)
  mkdirSync(dbPath, { recursive: true })
  console.log("Starting throwaway MongoDB replica set (can take ~1 min on slow disks)…")
  const rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" }, instanceOpts: [{ dbPath, launchTimeout: 180_000 }] })
  const url = rs.getUri("gowasel_preview")
  if (!url.startsWith("mongodb://127.0.0.1")) throw new Error("refusing: preview DB must be local")
  process.env.DATABASE_URL = url
  await uniqueIndexes(url)

  const prisma = new PrismaClient({ datasources: { db: { url } } })
  const { seedCatalog } = await import("../server/seed/catalog")
  await seedCatalog(prisma)
  const mk = async (u: typeof USER, role: "CLIENT" | "ADMIN") =>
    prisma.user.create({
      data: { email: u.email, name: u.name, role, passwordHash: await bcrypt.hash(u.password, 10), hasCompletedOnboarding: true, primaryIntent: "BUSINESS", accountStatus: "ACTIVE", wallet: { create: {} } },
    })
  await mk(USER, "CLIENT")
  await mk(ADMIN, "ADMIN")
  await prisma.$disconnect()

  const env = {
    ...process.env,
    DATABASE_URL: url,
    NEXTAUTH_URL: `http://localhost:${PORT}`,
    APP_URL: `http://localhost:${PORT}`,
    AUTH_SECRET: process.env.AUTH_SECRET || "local-preview-secret",
    NEXTAUTH_SECRET: process.env.AUTH_SECRET || "local-preview-secret",
    STORAGE_DRIVER: "local",
    STORAGE_LOCAL_DIR: ".storage-preview",
    REDIS_URL: "",
    EMAIL_SERVER_USER: "",
    EMAIL_SERVER_PASSWORD: "",
    WORKER_HEALTH_PORT: String(PORT + 1),
  }
  const children: ChildProcess[] = [
    spawn("npx", ["next", "start", "-p", String(PORT)], { env, stdio: "inherit", shell: true }),
    spawn("npx", ["tsx", "worker/index.ts"], { env, stdio: "inherit", shell: true }),
  ]
  console.log(`\nPreview: http://localhost:${PORT}\n  user : ${USER.email} / ${USER.password}\n  admin: ${ADMIN.email} / ${ADMIN.password}\nCtrl+C to stop (data is discarded).\n`)

  const stop = async () => {
    for (const c of children) c.kill()
    await rs.stop({ doCleanup: true, force: true }).catch(() => {})
    try {
      rmSync(".mongo-preview", { recursive: true, force: true })
    } catch {
      // files may stay locked briefly on Windows
    }
    process.exit(0)
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
