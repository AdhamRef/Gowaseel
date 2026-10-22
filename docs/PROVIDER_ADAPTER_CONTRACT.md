# Discovery provider adapter contract

Admins can only enable and route between **installed** adapters. Adding a source means writing and testing an adapter — typing a name in the admin cannot create one.

## Interface (`server/providers/types.ts`)

```ts
interface DiscoveryProvider {
  capabilities: ProviderCapabilities   // adapterKey, regions, categories, fields, maxPageSize,
                                       // credentialEnvVars, rightsSummary, defaultRights
  search(input: ProviderSearchInput, ctx: ProviderContext): Promise<ProviderPage>
  healthCheck(ctx: ProviderContext): Promise<HealthResult>   // must NOT spend money
}
```

- `search` receives the canonical query, a `limit` already bounded by budget and page size, an opaque `cursor`, and `ctx` (`config` snapshot, `AbortSignal`, `fetchImpl`, `getSecret(envVar)`).
- Return raw items mapped to `RawBusiness` (name, categories, address, lat/lng, phones, website, emails, socialLinks, externalId, permanentlyClosed), `nextCursor`, and `usage` (requests, queries, runs, rawRecords, detailCalls, enrichmentCalls, optional `vendorReportedCost`).
- Throw `ProviderError(message, kind, retryable)` — `AUTH`/`CONFIG` are not retried; `RATE_LIMIT`/`TIMEOUT`/`UPSTREAM` are retried with jittered backoff by the worker.
- Use `providerFetch` (`server/providers/http.ts`) for timeouts and error mapping. Never log secrets or payloads.
- `pricing`: `model` (`FREE` | `FREE_TIER` | `PAID`), the vendor's free allowance as `freeQuota` (`unit` requests/records, `perDay`/`perMonth`, set slightly below the vendor limit) and a short `summary` + `pricingUrl`. A FREE/FREE_TIER adapter with no configured price runs in free mode (see `docs/FREE_SOURCES.md`).
- `defaultRights`: conservative permitted uses + retention. If `displayRestricted: true`, the admin can never widen beyond `contentUses` (enforced in `effectiveUses` and the admin API).

## Steps to add an adapter

1. Create `server/providers/adapters/<name>.ts` implementing the interface; keep vendor SDK/keys server-side; credentials via env vars only.
2. Register it in `server/providers/registry.ts`.
3. Add a contract test with **mocked vendor payloads** (see `tests/unit/security.test.ts` → "provider adapter contracts"); never call paid APIs in CI.
4. Add a `SourceProvider` seed row (disabled, `UNREVIEWED`, empty cost model, zero caps) in `server/seed/catalog.ts`.
5. Complete the rights checklist, set verified pricing, FX and **non-zero spend caps** in `/admin/providers` (eligibility requires them), run a small benchmark, then enable.

The worker handles: budget ceilings, rate limiting, circuit breaking, retries, normalization, suppression, qualification, identity resolution, provenance and cost events. Adapters only fetch and map.
