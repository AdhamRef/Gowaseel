# Data center

Every business that any campaign finds (paid campaigns and free previews) is stored once in the `businesses` collection. `server/discovery/persist.ts` matches each new record to an existing business by external id, phone, domain or name. When a match is found it updates that business instead of creating a duplicate. So the database grows with each campaign and holds each business only once.

What the retention sweep (`server/retention.ts`) removes:
- **Evidence rows:** expired `business_evidence` rows (the per-field provenance) are deleted.
- **Display-restricted records:** sources such as Google Places get their content cleared after `freshUntil`.

Outscraper records are not cleared. They stay in `businesses` indefinitely.

## Admin: `/admin/data-center`

| Tab | What it shows |
|---|---|
| نظرة عامة | Total and weekly growth, how many records are shareable, deliveries, active customer access, new records per day (30 days), data completeness, and breakdowns by governorate, business group, type, activity evidence, source and status. Clicking any row opens the explorer with that filter applied. |
| استكشف الشركات | Every real record with filters for name, type or group, governorate and city, phone, website, email, rating, activity, source and status. Clicking a record opens a detail panel with full contacts, provenance and how often it was delivered. CSV export of the current filter, capped at 5,000 rows, ADMIN only, audit-logged. |
| وصول العملاء | Opens the data center to a chosen customer. Set the business types and governorates they can see (empty means all), a lead limit (or none), and an expiry. A live count shows what that scope contains. Access can be edited, revoked and re-opened; every change is audit-logged. |

OPERATORs get a read-only view: no grants and no export.

## Customer: `/dashboard/data-center`

The sidebar item appears only for customers with access.

- **Browsing** shows each company's name, type, area and rating, and which contact channels exist (as icons only). Contact details are hidden until the lead is taken.
- **Taking leads:** the customer can pick rows, or ask for "the first N of these results" (up to 500 at a time). The leads become a normal **completed campaign** in their account. The results table, saved leads, lists, status and export all work as for any campaign.
- **Credits:** no credits are charged. The grant's lead limit is the allowance.
- **Leads already owned** are skipped and not counted. This includes leads from the customer's own campaigns.
- **Limit enforcement** uses a guarded increment inside a transaction, so parallel requests can't exceed the limit. Requests are idempotent via the `Idempotency-Key` header.

## Which records customers can see (`shareableWhere`)

A record is shown to customers only if all of these hold:
- **Real and available:** it is not demo, and its status is `ACTIVE`. Closed, suppressed and merged records never count.
- **Not display-restricted.**
- **From a reusable source:** the source is `outscraper` or `owner_import`.
- **Reuse is permitted:** either the record was stored with `REUSE` permission, **or** its source's current rights review allows `REUSE`.

Outscraper is seeded as `DISPLAY` only (rights `UNREVIEWED`). So by default customers see nothing from it, and the admin overview shows how many records this blocks. Enabling **إعادة استخدام** for Outscraper in `/admin/providers` shares its existing records too.

That is a rights decision for the owner. The data comes from Google Maps through Outscraper, so check their terms before reselling it.

## Storage

The only new collection is `data_center_grants` (model `DataCenterGrant`, one row per user, unique `userId`). Leads that customers take reuse the existing `search_jobs` and `search_results` collections.

Apply the schema with `npx prisma db push` to create the unique index. The app works without the index, but a concurrent first grant for the same user could then create a duplicate row.

## Code

- `server/datacenter/filters.ts`: pure filter, scope and grant-state helpers (unit-tested).
- `server/datacenter/service.ts`: stats, admin browsing, grants, customer browsing, and taking leads (integration-tested).
- API routes: `app/api/admin/data-center/*` and `app/api/data-center/*`.
- UI: `components/admin-console/data-center/*`, `components/data-center/*` (shared filter bar) and `components/dashboard-app/data-center-view.tsx`.
