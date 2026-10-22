import type { Queue } from "bullmq"
import { logger } from "./logger"

/**
 * Durable job queue.
 *  - With REDIS_URL: BullMQ queue "search-jobs" (retry w/ exponential backoff).
 *  - Always: MongoDB is the source of truth. The worker also polls for QUEUED
 *    jobs and re-queues stale RUNNING ones, so a lost enqueue or Redis outage
 *    never strands a paid reservation. Claiming is atomic, so duplicate
 *    delivery (BullMQ + poller) cannot double-process or double-charge.
 * Discovery NEVER runs inside a Next.js request.
 */

export const SEARCH_QUEUE = "search-jobs"

let queue: Queue | null = null
let queueInit: Promise<Queue | null> | null = null

async function getQueue(): Promise<Queue | null> {
  const url = process.env.REDIS_URL
  if (!url) return null
  if (queue) return queue
  if (!queueInit) {
    queueInit = (async () => {
      const [{ Queue }, { default: IORedis }] = await Promise.all([import("bullmq"), import("ioredis")])
      const connection = new IORedis(url, { maxRetriesPerRequest: null, enableReadyCheck: false })
      queue = new Queue(SEARCH_QUEUE, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: { age: 24 * 3600, count: 1000 },
          removeOnFail: { age: 7 * 24 * 3600 },
        },
      })
      return queue
    })()
  }
  return queueInit
}

export async function enqueueSearchJob(jobId: string) {
  const q = await getQueue()
  if (!q) {
    logger.debug({ jobId }, "no REDIS_URL; job will be picked up by the worker poller")
    return false
  }
  // jobId as BullMQ id dedupes repeated enqueues of the same search.
  await q.add("discover", { jobId }, { jobId: `search-${jobId}` })
  return true
}

export async function queueHealth() {
  const q = await getQueue().catch(() => null)
  if (!q) return { driver: "mongo-poll", ok: true }
  try {
    const counts = await q.getJobCounts("waiting", "active", "failed", "delayed")
    return { driver: "bullmq", ok: true, counts }
  } catch (e) {
    return { driver: "bullmq", ok: false, error: e instanceof Error ? e.message : "redis error" }
  }
}
