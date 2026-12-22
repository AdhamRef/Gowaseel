# Phase 1 API contract — money and activation

Server side of FUNNEL.md Phase 1 (+ the Phase 4 tracking fixes). For the UI agents building the screens.
All endpoints return JSON with `Cache-Control: no-store`. Errors keep the existing shape
`{ "error": { "code": "VALIDATION_FAILED", "message": "<Arabic, safe to show>", "details": {…} } }`.
Money is always in **minor units** (`39900` = 399 EGP). Dates are ISO strings.

**No new `route.ts` files were added** (Vercel Hobby 12-function limit). Every change extends an existing handler
(query param, extra field, or a new method on an existing file). `POST /api/admin/payments` and `PATCH /api/me`
are new *methods* on existing route files.

**Nothing is sent on WhatsApp automatically.** Every WhatsApp thing is a `https://wa.me/…?text=…` link that a
human opens and sends. A link is `null` when its number is missing → **hide the button**.

---

## 0. New admin settings: `support` (all empty by default)

Read/write through the existing `GET/PUT /api/admin/settings?key=support` (versioned + audited, like every other key).

```json
{
  "businessWhatsapp": "",        // "+20 10 …" — empty = every buyer WhatsApp button hidden
  "supportHoursAr": "",          // «من الأحد للخميس، 10–6» — empty = not shown
  "reviewWindowMinutes": null,   // committed review time; null = make NO time promise
  "alertEmails": [],             // extra proof-alert emails (merged with env ADMIN_EMAILS)
  "alertWhatsapp": ""            // owner number, for admin screens only (nothing is sent)
}
```

The Vodafone Cash receiver name and wallet stay in `payments.vodafoneCash` (`recipientName`, `destinationNumber`).
The admin settings page (`app/admin/settings/page.tsx`, `components/admin-app/config-editor.tsx`) does not have a
form for `support` yet — a UI agent should add one (`configKey="support"`; `ConfigEditor`'s `configKey` union needs `"support"`).

Note: `content/business.ts` already has `whatsapp` and `hours` values. They are **not** used as fallbacks; the owner
should copy them into the `support` setting if they are the right ones.

---

## 1. Payment-proof alerts + admin queue summary

On every proof upload (`POST /api/payments/[orderId]/proof`, unchanged contract) the server now:

- creates an in-app notification for every `ADMIN` — `type: "ADMIN_PAYMENT_PROOF"`, `link: "/admin/payments/<orderId>"`,
  title «إثبات تحويل جديد: GW-… — 799 جنيه»;
- emails `ADMIN_EMAILS` (env, comma/space/semicolon separated) ∪ `support.alertEmails` through the existing mail layer.
  Fail-soft: broken SMTP is logged, the upload still succeeds.
- sets `order.waitingSince` (the queue's "waiting since").

### `PaymentQueueSummary` (used in several places)

```json
{
  "pendingReview": 3,
  "needsInfo": 1,
  "oldestWaitingSince": "2026-12-21T09:12:00.000Z",
  "oldestWaitingMinutes": 47,
  "oldestLevel": "warn",            // "ok" | "warn" | "late" | null (empty queue)
  "oldestOrderId": "6766…",
  "reviewWindowMinutes": null
}
```

Levels: `late` ≥ review window (120 min when no window is set), `warn` ≥ half of it, else `ok`.

Where to get it:

| Endpoint | Field | Who |
|---|---|---|
| `GET /api/me` | `paymentQueue` (only present for `role === "ADMIN"`) | admin shell badge (cheapest call for a nav badge) |
| `GET /api/admin/overview` | `paymentQueue` | ADMIN, OPERATOR |
| `GET /api/admin/dashboard` | `paymentQueue` | ADMIN, OPERATOR |
| `GET /api/admin/payments` | `summary` | ADMIN |

---

## 2. Admin payments API

### `GET /api/admin/payments` (queue — default view)

Query: `status?`, `kind?`, `flagged=true?`, `q?` (reference), `page`, `pageSize` (unchanged). Default status = PENDING_REVIEW + NEEDS_INFO.
Order is now **FIFO by `waitingSince`** (oldest proof first).

```json
{
  "total": 2, "page": 1, "pageSize": 25,
  "counts": { "PENDING_REVIEW": 2, "APPROVED": 14 },
  "summary": { "...": "PaymentQueueSummary" },
  "nextPendingOrderId": "6766aa…",
  "items": [
    {
      "id": "6766aa…", "reference": "GW-7K2M9QXA", "status": "PENDING_REVIEW", "amountMinor": 79900, "flags": [],
      "...": "all existing PaymentOrder fields",
      "user": { "id": "…", "name": "سارة", "email": "s@x.com" },
      "waitingSince": "2026-12-21T09:12:00.000Z",
      "waitingMinutes": 47,
      "waitingLevel": "warn",
      "expectedAmountMinor": 79900,
      "proof": {
        "submissionId": "6766ab…", "version": 1,
        "thumbnailUrl": "/api/admin/payments/6766aa…/screenshot/6766ab…",
        "submittedAt": "…", "senderNumber": "+2010…", "customerReference": "123456"
      },
      "buyerWhatsapp": "+201012345678",
      "followUpLink": "https://wa.me/201012345678?text=…",
      "plan": { "...": "PlanSummary (see §5) or null" }
    }
  ]
}
```

- `thumbnailUrl` is the existing authenticated screenshot route: use it directly as `<img src>` (admin cookie, `no-store`;
  each view is audited). `proof` is `null` when there is no submission or retention deleted it.
- `buyerWhatsapp`/`followUpLink` exist only when the buyer **opted in**. The prefilled text depends on status
  (awaiting transfer → «لسه مستني التحويل», under review → «وصلتنا صورة التحويل…», approved → «حملتك اشتغلت»).

### `GET /api/admin/payments?view=recovery` (unpaid-order recovery)

Vodafone Cash orders still `AWAITING_TRANSFER`, older than 2 h, not expired, oldest first.

```json
{
  "items": [
    {
      "id": "…", "reference": "GW-…", "amountMinor": 149900,
      "createdAt": "…", "expiresAt": "…", "ageMinutes": 1810,
      "stage": "24h",                       // "2h" | "24h"
      "remindersSent": ["2h", "24h"],       // emails already sent
      "user": { "id": "…", "name": "…", "email": "…" },
      "buyerWhatsapp": "+2010…", "followUpLink": "https://wa.me/…?text=…",
      "plan": { "...": "PlanSummary or null" }
    }
  ],
  "counts": { "2h": 4, "24h": 2 },
  "mailConfigured": true
}
```

### `POST /api/admin/payments` — `{ "action": "SEND_REMINDERS" }`

Sends the due reminder emails now (the worker's hourly sweep does the same). Response:
`{ "considered": 6, "sent": 2, "skipped": 4, "mailConfigured": true }`. Each stage is emailed at most once
(an order first seen after 24 h gets only the 24 h email). Audited as `PAYMENT_REMINDERS_SENT`.

### `GET /api/admin/payments/[orderId]`

Existing `{ order, user, investigation }` plus:

```json
{ "queue": { "...": "same Phase 1 fields as a list item (waitingSince … plan)" }, "nextPendingOrderId": "…" }
```

### `POST /api/admin/payments/[orderId]`

Body unchanged: `{ "action": "APPROVE" | "REJECT" | "REQUEST_INFO", "data": {…} }`. Response now includes the next order:

```json
{ "order": { "id": "…", "status": "APPROVED", "fulfilledAt": "…" }, "nextPendingOrderId": "…" }   // null = queue empty
```

APPROVE `data` — the independent-verification checklist is still **required**. New: one-click «المبلغ مطابق»:

```json
{ "useExpectedAmount": true,
  "checklist": { "checkedWalletHistory": true, "amountMatches": true, "destinationMatches": true, "senderOrReferenceChecked": true, "notPreviouslyUsed": true },
  "verifiedExternalReference": "optional", "note": "optional" }
```

`verifiedAmountMinor` still works (and wins if both are sent; a mismatch → `AMOUNT_MISMATCH` 422). Exactly-once
fulfilment, audit log (`checklist.oneClickAmount: true` when the shortcut was used) and role checks are unchanged.

---

## 3. Optional WhatsApp number

### `POST /api/auth/signup`

```json
{ "name": "…", "email": "…", "password": "…", "acceptTerms": true,
  "phone": "010 1234 5678",          // optional; Egyptian MOBILE only (010/011/012/015), any format incl. ٠١٠…, +20, 0020
  "whatsappOptIn": true }            // optional; true = may message about payment + "campaign ready" ONLY
```

- Stored as `User.phone = "+201012345678"`, `whatsappOptIn`, `whatsappOptInAt`.
- Errors (HTTP 400, new shape): `{ "error": { "code": "VALIDATION_FAILED", "message": AUTH.whatsappInvalid | AUTH.whatsappRequired, "details": { "field": "phone" } } }`.
  (The old `{ "error": "<string>" }` shape is still used for the other field errors.)
- Copy: `AUTH.whatsappLabel`, `AUTH.whatsappHint`, `AUTH.whatsappOptInLabel`, `AUTH.whatsappInvalid`, `AUTH.whatsappRequired` (`content/copy/auth.ts`).
- Records `whatsapp_opted_in` (server event).

### `GET /api/me` → adds `"whatsapp": { "phone": "+2010…" | null, "optIn": true }`

### `PATCH /api/me` — set/clear later (Google sign-ups never see the signup form)

Body `{ "phone": "01012345678" | null, "whatsappOptIn": true }` → `{ "whatsapp": { "phone": "+201012345678", "optIn": true } }`. Rate-limited 20/h.

### Helpers — `lib/whatsapp.ts` (pure, client + server)

| Function | Returns |
|---|---|
| `normalizeEgyptMobile(raw)` | `"+2010…"` or `null` |
| `waMeLink(phone, text?)` | `"https://wa.me/2010…?text=…"` or `null` (→ hide) |
| `maskEgyptMobile(phone)` | `"010 •••• ••82"` |
| `buyerProofMessage({ reference, amountMinor })` | «أهلًا، حوّلت 799 جنيه على فودافون كاش لطلب رقم GW-…» |
| `adminUnpaidFollowUpMessage`, `adminProofReceivedMessage`, `adminCampaignReadyMessage` | Arabic follow-ups (texts in `PAYMENT.wa`, `content/copy/payment.ts`) |
| `egpText(amountMinor)` | «799 جنيه» |

---

## 4. Coverage estimate (plan reveal `/start/plan/[id]`)

### `GET /api/plans/[id]?include=coverage`

Same owner rules as `GET /api/plans/[id]` (signed-in owner, or the anonymous visitor's httpOnly plan cookie).
Rate-limited 30/h per IP; cached in memory 30 min per (types, governorate, city). Without `include` the response is unchanged.

```json
{
  "plan": { "...": "PublicPlan (now also has packageKey)" },
  "coverage": {
    "planId": "…",
    "demo": false,
    "level": "medium",                       // "none" | "low" | "medium" | "high"
    "band": { "min": 150, "labelAr": "+150 نشاط" },
    "count": 173,                            // exact stored count — show the band, not this
    "governorateCount": 640,                 // when a city was chosen: whole governorate; else null
    "scope": { "typesLabel": "مطاعم وكافيهات", "areaLabel": "الدقي، الجيزة", "categoryKeys": ["restaurants","cafes"], "governorateKey": "giza", "cityKey": "dokki" },
    "method": "stored_records",
    "methodLabelAr": "عدد الأنشطة المطابقة اللي جمعناها قبل كده في قاعدة جوميكسو. ده الحد الأدنى، مش وعد بعدد — …",
    "source": "gomexo_database",
    "sourceLabelAr": "قاعدة جوميكسو",
    "asOf": "2026-12-19T14:02:11.000Z",      // newest collection date among matches (null when none)
    "computedAt": "…",
    "samples": [
      { "name": "مطعم الن•••", "type": "مطاعم", "area": "الدقي، الجيزة", "phoneMasked": "010 •••• ••82",
        "hasWebsite": true, "rating": 4.4, "source": "بيانات أعمال عامة", "collectedAt": "2026-12-18T…" }
    ],
    "suggestedPackageKey": null,             // "basic" (smallest) when level is none/low, else null
    "messageAr": "عندنا عدد كويس من الأنشطة المطابقة…"
  }
}
```

Honesty rules (enforced server-side):
- Counts only real, `ACTIVE`, non-display-restricted stored businesses of the plan's types (incl. sub-types) in its area.
  It is a **floor**: a paid campaign also searches live sources. Show `methodLabelAr` next to the number.
- Samples are masked on the server; the full phone, website, address and full name never leave it.
- `demo: true` = no real record exists and only demo/fixture records matched → label it as a sample, never as supply.
- `level: "none"` → `samples: []`, honest `messageAr`, `suggestedPackageKey` = smallest package.
- Errors: `NOT_FOUND` (not your plan), `CONFLICT` (plan has no answers yet), `RATE_LIMITED`.

### `PUT /api/plans/[id]` with exactly `{ "packageKey": "growth" }`

Records the package picked on the plan reveal (no account needed). Returns `{ plan }` with `plan.packageKey`.
Records `package_selected` **server-side** (`placement: "plan"`) — don't also `track("package_selected")` for this click.
Any other body is the existing "edit answers" call. Checkout with `audiencePlanId` also stores the order's package on the plan.

---

## 5. Saved unpaid plan on the dashboard

`GET /api/dashboard/summary` → `state` can now be:

```json
{
  "kind": "planReady",
  "plan": {
    "id": "…", "status": "READY",            // or "PAYMENT_PENDING"
    "label": "مطاعم · الجيزة",
    "types": ["مطاعم"], "area": "الجيزة",
    "categoryKeys": ["restaurants"], "governorateKey": "giza", "cityKey": null,
    "packageKey": "growth", "packageName": "…", "priceMinor": 79900     // null when no package picked yet
  },
  "order": { "id": "…", "reference": "GW-…", "status": "AWAITING_TRANSFER", "amountMinor": 79900 },  // null = no open order
  "href": "/dashboard/billing/<orderId>"     // or "/start/continue?plan=<id>&package=<key>" when there's no open order
}
```

Shown when the customer **has never had a paid order approved** and has a plan in `READY`/`PAYMENT_PENDING`
(newest first). Priority: `resume` > `planReady` > `pendingPayment` > … (others unchanged). `order.status` is
`AWAITING_TRANSFER | PENDING_REVIEW | NEEDS_INFO`; an expired/cancelled order gives `order: null` (start checkout again).

`PlanSummary` is the same object used in admin queue items (`plan`) and the buyer order (`plan`).

---

## 6. Buyer order presenter

`GET /api/payments/[orderId]` (and the proof upload response) → `order` gains:

```json
{
  "plan": { "...": "PlanSummary" },                // null for top-ups / courses
  "recommendedPackageKey": "growth",               // the plan's/order's own package — never a default to the priciest
  "support": {
    "receiverName": "أدهم سليمان",                  // null = not configured or card order
    "wallet": "01000000000",                       // masked once the order is settled; null for card orders
    "supportHours": null,                          // support.supportHoursAr
    "reviewWindowMinutes": null,                   // null → show PAYMENT.noApprovalTime, no promise
    "whatsappNumber": null,                        // support.businessWhatsapp
    "whatsappLink": null                           // wa.me prefilled with order number + amount; null → hide button
  },
  "waitingSince": "…"                              // PENDING_REVIEW only, else null
}
```

All existing fields are unchanged (`destinationNumber`, `recipientName`, `instructions`, `submissions`, `campaign`, …).

### Before an order exists (confirm-and-pay screen): `GET /api/packages` → `support`

```json
{ "support": { "receiverName": "…" , "supportHours": null, "reviewWindowMinutes": null, "whatsappNumber": null, "whatsappLink": "https://wa.me/20…" } }
```

Same values as above minus the wallet number (only shown once an order exists) and with an un-prefilled WhatsApp link.
`receiverName` is null while Vodafone Cash checkout is disabled. Pre-select the package from `plan.packageKey`
(`GET /api/plans/[id]`) or the `?package=` the visitor came with — never default to the most expensive one.

---

## 7. Unpaid-order reminders (email)

Worker hourly sweep (`server/retention.ts`) → `sendUnpaidReminders()`: emails the buyer at 2 h and 24 h after an
unpaid Vodafone Cash order was created, once per stage, only when SMTP works. Copy: `PAYMENT.reminder` in
`content/copy/payment.ts`. WhatsApp follow-up stays manual (recovery list above).

---

## 8. Tracking

| Change | Where |
|---|---|
| New server event `lead_status_changed` (props `jobId`, `status`, `label` = previous status, `first`) | `setProspectStatus` — once per lead per status, only on a real change |
| New server event `whatsapp_opted_in` (`placement: "signup" | "account"`) | signup, `PATCH /api/me` |
| `package_selected` server-side for the plan page | `PUT /api/plans/[id] { packageKey }` |
| `payment_approved` gains `minutesFromProof` (proof → approval, manual reviews) | the #1 operational metric |
| Meta `CompleteRegistration`: CAPI on signup (marketing consent only) + browser helper `trackRegistrationPixel(userId)` in `lib/client/track.ts`, shared event id `registration_<userId>` | **UI: call `trackRegistrationPixel(session.user.id)` once on `/start/continue`** (no-op without marketing consent; once per browser) |
| `META_EVENT_MAP` (server) documents registration → CompleteRegistration, payment_started → InitiateCheckout, payment_approved → Purchase | `server/analytics/meta.ts` |
| Admin funnel steps: removed dead `preview_viewed`; added `strategy_viewed`, `package_selected`, `lead_status_changed`. KPI pairs: `previewToRegistration` → `strategyToRegistration`; new `strategyToApproved`, `proofToApproved`, `approvedToActivated` | `server/analytics/report.ts`. **UI: `app/admin/funnel/page.tsx` needs Arabic labels for the new steps/KPIs** |
| Essential first-party events without analytics consent | see below |

**Consent.** `ESSENTIAL_CLIENT_EVENTS` (`landing_page_view`, `primary_cta_click`, `onboarding_started`,
`location_selected`, `business_details_completed`, `campaign_configured`, `strategy_viewed`, `package_viewed`,
`package_selected`) are now counted without analytics consent — **with no identifier at all**: the browser sends
`{ events }` without `anonymousId`/`sessionId` and sets no cookie; the server stores `userId/anonymousId/sessionId/utm/variants = null`.
`POST /api/events` answers `{ accepted, reason: "essential_only" }`. With consent nothing changed. The Meta Pixel is
still marketing-consent-gated. `track()` handles this automatically; UI code doesn't change.
Caveat: anonymous events count as one actor each in the funnel report (counts, not people).

---

## Data model changes (`prisma/schema.prisma`, MongoDB — no migration)

- `User.whatsappOptIn Boolean @default(false)`, `User.whatsappOptInAt DateTime?` (number stays in `User.phone`, E.164).
- `PaymentOrder.waitingSince DateTime?`, `PaymentOrder.remindersSent String[]`.
- `AudiencePlan.packageKey String?`.
- New admin config key `support`.
