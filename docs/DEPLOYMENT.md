# Deployment & admin runbook

## Topology

| Component | Requirement |
|---|---|
| Web | Next.js (`npm run build && npm start`), stateless, ≥1 instance behind HTTPS. Vercel works for web **only** |
| Worker | Separate long-running process (`npm run worker`) on a VM/container platform (Railway, Render, Fly, ECS, a VPS…). **Not** serverless; Vercel cannot host it |
| MongoDB | **Replica set** (Atlas M0+ is a replica set). Transactions are required |
| Redis | Recommended for BullMQ (Upstash/Redis Cloud/self-hosted, `maxmemory-policy noeviction`). Without it the worker polls MongoDB every 5 s |
| Object storage | Private S3-compatible bucket (S3 or Cloudflare R2). Block public access. `STORAGE_DRIVER=s3` |
| Email | Optional SMTP; in-app notifications always work |

## Secrets / env

See `.env.example`. Must set in production: `AUTH_SECRET` (+ same `NEXTAUTH_SECRET`), `NEXTAUTH_URL`/`APP_URL` (https), `DATABASE_URL`, `REDIS_URL`, `STORAGE_DRIVER=s3` + `S3_*`. Provider keys only when a provider is approved. The Vodafone wallet number is configured in the admin, not env.

## First deploy

```bash
npx prisma db push        # additive on MongoDB: creates new collections/indexes; existing data kept
npm run db:seed           # create-only catalog seed (safe to re-run)
npm run admin:promote -- owner@example.com
```
`db push` on an existing database: new fields on existing models (`users`, `audit_logs`) are optional, so existing documents stay readable. Take an Atlas snapshot before the first push. If a unique index fails because of pre-existing duplicate data, Prisma reports it — fix the data, then re-run.

## Health checks

- Web: `GET /api/health` → `{ok, db, queue}` (503 when DB is down).
- Worker: `GET :8081/healthz` → 503 if DB/Redis down or the poll loop stalled.
- Alert on: worker unhealthy, jobs stuck in RUNNING > 10 min, FAILED spike, `PENDING_REVIEW` payments older than your SLA, provider circuit OPEN, spend near caps.

## Admin setup checklist

1. `/admin/settings` → Vodafone Cash: number, recipient, instructions, enable.
2. `/admin/settings` → search & credits rules (creditsPerRecord, trial previews, limits).
3. Plans and prices live in `content/plans.ts` (edit the file and redeploy).
4. `/admin/course` → instructor bio (real only), publish lessons as content is supplied (video hosting you have rights to).
5. `/admin/providers` → keep demo for beta *or* approve a provider (rights checklist, pricing, FX, caps, benchmark) and switch primary.
6. Legal: have `/privacy`, `/terms`, `/acceptable-use` reviewed by Egyptian counsel.

## Operations

- **Payments:** follow `docs/VODAFONE_CASH_GUIDE.md`.
- **Opt-out requests** arrive via `/contact` (topic OPT_OUT) → `/admin/privacy` → add suppression (businesses are hidden and never delivered again).
- **Stuck job:** the worker re-queues expired locks automatically (3 attempts), then settles as FAILED/PARTIAL with unused credits released. Admin can cancel from `/admin/jobs/[id]`.
- **Wallet questions:** `/admin/users/[id]` shows ledger + reconciliation; corrections are new ADMIN_ADJUSTMENT rows with a reason.
- **Backups:** Atlas continuous backup; bucket versioning on.
- **Scaling:** add worker replicas (claiming is atomic); raise `WORKER_CONCURRENCY` cautiously (provider rate limits are shared via MongoDB).

## Staged rollout (recommended)

1. 10–20 beta users, demo or one approved provider, low caps.
2. Sample queries: restaurants, software companies, real estate, factories × Cairo, Giza, Alexandria.
3. Compare per provider: unique qualified records, missing fields, latency, cost per qualified record, rights fit, complaints/opt-outs.
4. Enter real invoices; review margins in `/admin/provider-costs`; only then adjust package prices.
