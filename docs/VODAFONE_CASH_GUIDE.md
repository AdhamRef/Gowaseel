# Vodafone Cash — manual payments & admin verification guide

Launch payments are **manual**. There is no automatic gateway, no webhook, no OCR. A screenshot is **evidence for review, never confirmation** — screenshots are trivially forged or reused.

## 1. One-time setup (ADMIN)

`/admin/settings` → «إعدادات فودافون كاش»:

| Setting | Notes |
|---|---|
| enabled | Checkout stays disabled until enabled **and** a number + recipient are set |
| destinationNumber | The receiving wallet. Never commit it to source or `.env` |
| recipientName | Name shown to customers (as it appears on the wallet) |
| instructionsAr | Shown on each order (snapshotted per order) |
| orderExpiryHours | Unpaid orders expire (default 72 h) |
| screenshot limits | Max bytes / dimensions / allowed types (JPEG, PNG, WebP) |
| maxSubmissionsPerOrder | Resubmission cap |
| screenshotRetentionDays | Screenshots of settled orders are deleted after this (default 180) |

Every save requires a reason and creates a version + audit entry. **Changes affect new orders only**; each order keeps its snapshot (number, recipient, instructions, amount, credits).

## 2. Customer flow

1. Chooses a credit package (`/dashboard/credits`) or the course (`/dashboard/course`). The server creates an order with an immutable amount and a reference like `GW-7K2M9QXR` — status **AWAITING_TRANSFER**.
2. Transfers the exact amount via Vodafone Cash outside the app.
3. Uploads the screenshot (required) + optional sender number / transaction reference → **PENDING_REVIEW**. The page states clearly that activation happens only after manual review.
4. Sees status on `/dashboard/billing`: Waiting for transfer · Under review · More information needed · Approved/activated · Rejected · Expired. Can resubmit after NEEDS_INFO or REJECTED (versioned; old versions kept).

## 3. Reviewing an order (ADMIN only — OPERATORs cannot approve)

Open `/admin/payments` → order.

**Before approving, verify independently in the actual wallet** (Vodafone Cash app / transaction SMS / statement):

1. ☐ An incoming transfer exists in the wallet history (not just in the screenshot).
2. ☐ The **received** amount equals the order amount exactly (enter the amount you actually received — a mismatch is blocked; use *Request info* or *Reject*).
3. ☐ It arrived on the destination number shown in the order snapshot.
4. ☐ Sender number / transaction reference / time match the submission.
5. ☐ This transfer has not already been used for another order (enter the wallet transaction reference — it is enforced unique; a reused reference is blocked for manual investigation).

Then confirm in the dialog. On approval, in one transaction and **exactly once**:
- **Credits order** → package credits added via the ledger (`PURCHASE`).
- **Course order** → enrollment created + included credits (default 50) via the ledger (`COURSE_GRANT`).

Double clicks, retries and two admins approving simultaneously cannot double-credit (conditional status transition + unique fulfillment keys — covered by integration tests).

### Flags (investigation hints only)

| Flag | Meaning |
|---|---|
| DUPLICATE_SCREENSHOT | Identical image bytes were submitted on another order |
| DUPLICATE_CUSTOMER_REFERENCE | The customer-typed reference appears on another order |
| REFERENCE_ALREADY_VERIFIED | That reference was already verified by an admin on another order |
| RESUBMISSION | Not the first proof for this order |

Flags never auto-approve or auto-reject. Resized/re-encoded copies of a screenshot will not match by hash — always check the wallet.

### Other decisions

- **Request info** (NEEDS_INFO): e.g. "ابعت رقم العملية" — customer can resubmit.
- **Reject** (with reason): grants nothing; customer can resubmit or contact support.
- Mistakes after approval: issue a documented **credit adjustment** from `/admin/users/[id]` (signed amount + reason + order id). Ledger rows are never edited or deleted.

## 4. Privacy

Screenshots are stored in a private bucket under random keys, streamed only to ADMINs through an authenticated endpoint (each view audited), never via public URLs, never logged. Sender numbers are optional and are cleared together with the screenshot after retention. Customers never see admin notes.

## 5. Future gateway

`PaymentEvent` (unique provider event id + payload digest) and the fulfillment function are ready for an automatic gateway adapter; none is integrated or enabled.
