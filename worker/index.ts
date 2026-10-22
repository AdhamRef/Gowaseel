/**
 * Gowasel background worker — run as a SEPARATE long-lived Node process
 * (`npm run worker`), never inside Next.js/serverless.
 *
 *  - BullMQ consumer for "search-jobs" when REDIS_URL is set
 *  - MongoDB poller: picks up QUEUED jobs (no Redis / lost enqueue) and
 *    requeues RUNNING jobs whose lock expired (crashed worker)
 *  - AI phase of AI_PROSPECTING campaigns (after the search settles)
 *  - Hourly retention sweep + order expiry
 *  - /healthz HTTP endpoint for orchestrator health checks
 */
import http from "http"
import os from "os"
import { prisma } from "@/server/db"
import { logger } from "@/server/logger"
import { env } from "@/server/env"
import { SEARCH_QUEUE, queueHealth } from "@/server/queue"
import { findQueuedJobIds, processSearchJob, reapStaleJobs } from "@/server/discovery/processJob"
import { runRetentionSweep } from "@/server/retention"
import { findPendingAiJobIds, processAiPhase } from "@/server/ai/engine"

const workerId = `${os.hostname()}:${process.pid}`
const concurrency = env().WORKER_CONCURRENCY
const POLL_MS = 5000
const RETENTION_MS = 60 * 60_000

let stopping = false
let active = 0
let lastPollAt: Date | null = null
let bullWorker: { close: () => Promise<void> } | null = null

const aiRunning = new Set<string>()

async function runJob(jobId: string) {
  active++
  try {
    const result = await processSearchJob(jobId, { workerId })
    // AI_PROSPECTING campaigns continue straight into the AI phase.
    await runAiPhase(jobId)
    return result
  } finally {
    active--
  }
}

async function runAiPhase(jobId: string) {
  if (aiRunning.has(jobId)) return
  aiRunning.add(jobId)
  try {
    await processAiPhase(jobId)
  } catch (e) {
    logger.error({ err: e instanceof Error ? e.message : e, jobId }, "AI phase failed")
  } finally {
    aiRunning.delete(jobId)
  }
}

async function pollOnce() {
  lastPollAt = new Date()
  await reapStaleJobs()
  const free = concurrency - active
  if (free <= 0) return
  // With Redis, give BullMQ 30s to deliver before the poller steps in.
  const ids = await findQueuedJobIds(process.env.REDIS_URL ? 30_000 : 0, free)
  for (const id of ids) {
    runJob(id).catch((e) => logger.error({ err: e instanceof Error ? e.message : e, jobId: id }, "poller job failed"))
  }
  // AI phases of settled campaigns (cancelled ones release their units here).
  const left = concurrency - active - ids.length
  if (left > 0) {
    for (const id of await findPendingAiJobIds(left)) {
      if (aiRunning.has(id)) continue
      active++
      runAiPhase(id).finally(() => active--)
    }
  }
}

async function startBull() {
  const url = process.env.REDIS_URL
  if (!url) {
    logger.warn("REDIS_URL not set — running in MongoDB poll mode (fine for dev/small scale)")
    return
  }
  const [{ Worker }, { default: IORedis }] = await Promise.all([import("bullmq"), import("ioredis")])
  const connection = new IORedis(url, { maxRetriesPerRequest: null, enableReadyCheck: false })
  const w = new Worker(
    SEARCH_QUEUE,
    async (job) => {
      const { jobId } = job.data as { jobId: string }
      return runJob(jobId)
    },
    { connection, concurrency },
  )
  w.on("failed", (job, err) => logger.warn({ bullJobId: job?.id, err: err.message, attemptsMade: job?.attemptsMade }, "bull job failed"))
  w.on("error", (err) => logger.error({ err: err.message }, "bull worker error"))
  bullWorker = w
  logger.info({ concurrency }, "BullMQ worker started")
}

function startHealthServer() {
  const port = env().WORKER_HEALTH_PORT ?? 8081
  const server = http.createServer(async (req, res) => {
    if (req.url !== "/healthz") {
      res.writeHead(404).end()
      return
    }
    try {
      await prisma.$runCommandRaw({ ping: 1 })
      const q = await queueHealth()
      const stale = lastPollAt ? Date.now() - lastPollAt.getTime() > POLL_MS * 6 : true
      const ok = q.ok && !stale && !stopping
      res.writeHead(ok ? 200 : 503, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ ok, workerId, active, lastPollAt, queue: q }))
    } catch (e) {
      res.writeHead(503, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ ok: false, error: e instanceof Error ? e.message : "unhealthy" }))
    }
  })
  server.listen(port, () => logger.info({ port }, "worker health endpoint listening"))
  return server
}

async function main() {
  logger.info({ workerId, concurrency }, "worker starting")
  await prisma.$connect()
  await startBull()
  const health = startHealthServer()

  const poll = setInterval(() => {
    if (!stopping) pollOnce().catch((e) => logger.error({ err: e instanceof Error ? e.message : e }, "poll failed"))
  }, POLL_MS)
  const retention = setInterval(() => {
    if (!stopping) runRetentionSweep().catch((e) => logger.error({ err: e instanceof Error ? e.message : e }, "retention failed"))
  }, RETENTION_MS)
  void pollOnce()
  void runRetentionSweep().catch(() => {})

  const shutdown = async (signal: string) => {
    if (stopping) return
    stopping = true
    logger.info({ signal, active }, "worker shutting down")
    clearInterval(poll)
    clearInterval(retention)
    await bullWorker?.close().catch(() => {})
    // Give in-flight jobs time to finish; locks expire and get requeued otherwise.
    const deadline = Date.now() + 25_000
    while (active > 0 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 250))
    health.close()
    await prisma.$disconnect()
    process.exit(0)
  }
  process.on("SIGTERM", () => void shutdown("SIGTERM"))
  process.on("SIGINT", () => void shutdown("SIGINT"))
}

main().catch((e) => {
  logger.fatal({ err: e instanceof Error ? e.message : e }, "worker failed to start")
  process.exit(1)
})
