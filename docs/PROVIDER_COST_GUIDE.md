# Provider cost optimization & switching guide

All numbers in the admin cost screens are **internal**. `USAGE` events are computed from the cost formula you configure (or vendor-reported cost when an API returns it). `INVOICE` events are what you enter from real vendor bills. Configured estimates never change what vendors actually charge.

## Switching engines (no deploy needed)

`/admin/providers` → routing policy:

| Mode | Picks |
|---|---|
| MANUAL_PRIMARY | Your primary, then your ordered fallback chain |
| CHEAPEST_ELIGIBLE | Lowest expected EGP per qualified record (observed 30-day cost/yield, else formula at an assumed 50% yield) |
| QUALITY_FIRST | Highest observed qualified-unique yield |
| AUTO_BALANCED | Yield per EGP, tie-broken by priority |

Always: permitted cache/licensed DB first (if "cache first" is on) → chosen provider → fallbacks that are *fallback-eligible*. Providers that are disabled, unreviewed/blocked, missing credentials, circuit-open, without a cost model or without spending caps are skipped automatically. Demo is never mixed with real providers.

Changes are confirmed, versioned (rollback available) and audited, and apply to **new jobs only** — each job stores an immutable snapshot of its chain, configs, prices and caps.

**Kill switch** stops all new searches immediately.

## Cost model per provider

`cost = perRun×runs + perQuery×queries + perRawRecord×raw + perDetailCall×details + perEnrichmentCall×enrichments`, floored at `fixedMinimum` per call, in the vendor currency × `fxRateToEgp` (record the FX date; a >20% FX change requires confirmation; FX older than 30 days is flagged).

Hard ceilings (all required for any paid provider): **max per job**, **daily**, **monthly** EGP, plus optional **global daily** cap on the policy. The worker checks the projected cost of every call *before* making it; when a ceiling would be exceeded it stops that provider, tries the next permitted one, or finishes with honest partial results (`BUDGET_EXCEEDED`). Customers are never charged more than their reservation.

## The metric that matters

```
effectiveCostPerQualifiedBusiness = (discovery + detail + enrichment + retry costs)
                                    / unique qualified delivered businesses
```
Zero denominator → shown as N/A and the spend is still recorded (`SPEND_WITH_ZERO_QUALIFIED` warning).

`/admin/provider-costs` shows the waterfall (discovery estimate, benchmarks, retries, detail/enrichment calls, infrastructure estimate per record, payment cost %), invoiced totals vs estimates, and **per-package contribution margin** using observed cost — with warnings when margin < target or cost/record > threshold.

## Choosing the cheapest *acceptable* engine

1. Run the read-only **simulator** for the sample matrix (restaurants, software companies, real estate, factories × Cairo, Giza, Alexandria). It labels whether yield is observed or assumed.
2. For shortlisted, rights-approved providers, run small **benchmarks** (≤20 records, explicit max budget). Compare unique qualified records, missing fields, latency, cost per qualified record.
3. Pick the cheapest provider whose rights fit your use (export? reuse?) and whose completeness meets your qualification rules — a cheap source you cannot legally export is not cheaper.
4. Enter real invoices monthly; re-check margins; adjust credit package prices only from measured unit economics (current packages are hypotheses).

## Hypothetical example (NOT a quote)

Assume a vendor at $0.003 per raw record, FX 50 EGP/USD, 60% qualified unique yield: 1000 raw = $3 = 150 EGP → 600 qualified → **0.25 EGP per qualified record**. The 149 EGP/100-credit package would then cost ≈ 25 EGP + infrastructure for 100 records. Real vendor prices, Egyptian coverage and duplicate rates vary — measure before trusting this.
