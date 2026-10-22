import { existsSync, mkdirSync, readdirSync, rmSync } from "fs"
import path from "path"
import { MongoClient } from "mongodb"
import { MongoMemoryReplSet } from "mongodb-memory-server"
import { Prisma } from "@prisma/client"
import type { TestProject } from "vitest/node"

let rs: MongoMemoryReplSet | null = null
const root = path.resolve(process.env.TEST_MONGO_DBPATH || ".mongo-test")
const dbPath = path.join(root, `run-${process.pid}-${Date.now()}`)

function tryRm(p: string) {
  try {
    rmSync(p, { recursive: true, force: true })
  } catch {
    // Windows may keep files locked briefly after mongod exits; harmless.
  }
}

/**
 * Create every @unique / @@unique index declared in schema.prisma (read from
 * Prisma's DMMF, so it always matches the schema). This is what the
 * idempotency/exactly-once tests rely on, and is far faster than a full
 * `prisma db push` on slow disks. Collections are created implicitly.
 */
async function createUniqueIndexes(url: string) {
  const client = new MongoClient(url)
  await client.connect()
  const db = client.db()
  for (const model of Prisma.dmmf.datamodel.models) {
    const coll = model.dbName ?? model.name
    const dbField = (name: string) => {
      const f = model.fields.find((x) => x.name === name)
      return f?.dbName ?? (name === "id" ? "_id" : name)
    }
    const specs: { key: Record<string, 1>; name: string }[] = []
    for (const f of model.fields) {
      if (f.isUnique && !f.isId) specs.push({ key: { [dbField(f.name)]: 1 }, name: `${f.name}_unique` })
    }
    for (const u of model.uniqueIndexes) {
      specs.push({ key: Object.fromEntries(u.fields.map((n) => [dbField(n), 1 as const])), name: `${u.fields.join("_")}_unique` })
    }
    await db.createCollection(coll).catch(() => {})
    if (specs.length) await db.collection(coll).createIndexes(specs.map((s) => ({ ...s, unique: true })))
  }
  await client.close()
}

export async function setup(project: TestProject) {
  // Clear data dirs left by earlier runs.
  for (const d of existsSync(root) ? readdirSync(root) : []) tryRm(path.join(root, d))
  mkdirSync(dbPath, { recursive: true })
  rs = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
    // Data files on the project drive (mongod refuses to start with <500MB
    // free); generous launch timeout for slow disks.
    instanceOpts: [{ dbPath, launchTimeout: 180_000 }],
  })
  const url = rs.getUri("gowasel_test")
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(url)) throw new Error("unexpected test database url")
  await createUniqueIndexes(url)
  project.provide("testDatabaseUrl", url)
}

export async function teardown() {
  await rs?.stop({ doCleanup: true, force: true })
  tryRm(".storage-test")
  tryRm(dbPath)
}
