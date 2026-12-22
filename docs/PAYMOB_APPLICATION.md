# Paymob application (individual)

The owner is applying to Paymob **as an individual** (no company, no commercial register). This checklist covers what the website now has, what the owner must fill in or decide, and what to ask Paymob.

Paymob does not publish an official go-live checklist. Its developer docs say live access needs "completed business verification", a review of the business category and a signed agreement. That process applies to companies and individuals alike. The website items below are what payment reviewers in Egypt commonly check.

## 1. What the site has now

| Page | Route | What it shows |
|---|---|---|
| Terms and conditions | `/terms` | Who provides the service (individual), eligibility (18+), packages and balance, payment by gateway or Vodafone Cash, a refund summary, liability, governing law (Egypt) |
| Privacy policy | `/privacy` | Data controller, Law 151/2020, payment data (card details are never seen or stored), service providers, cookies, rights, contact |
| Refund and cancellation | `/refund-policy` | Refund of the unused balance (pro rata at the package per-client price; full if nothing used) within N days, errors always refunded, how to request, review and payout times, cancellation, chargebacks |
| Service delivery | `/delivery-policy` | Digital service with no shipping, when balance is added (gateway vs Vodafone Cash), how results are delivered, what to do if something is missing |
| Acceptable use | `/acceptable-use` | Unchanged, with "draft" removed from the title |
| About | `/about` | What the service does, who runs it (individual), prices in EGP, links to all policies |
| Contact | `/contact` | Form plus the operator's email, phone, WhatsApp, address and hours |
| Pricing | `/pricing` | Public package prices in EGP (from the database) |
| Footer | every page | Links to all of the above, plus the operator's name, email and phone |

All identity details come from one file, `content/business.ts`. Empty fields are hidden, so the site never shows placeholders. The refund numbers come from `REFUND_TERMS` in the same file. The "draft / needs legal review" banner was removed from every policy page.

## 2. Fill in before applying (`content/business.ts`)

- [ ] `ownerName`: your full name **exactly as on your national ID**. It must match your bank account name.
- [ ] `ownerNameEn`: the same name in English, as on your bank account.
- [ ] `email`: a support email. An address on your own domain (for example `support@yourdomain`) looks far more trustworthy than Gmail.
- [ ] `phone` and `whatsapp`: a number you answer. Paymob may call it.
- [ ] `address`: at least city and governorate; a full street address is better.
- [ ] `website`: your live domain.
- [ ] `taxNumber`: only if you have registered with the Tax Authority (see section 4).
- [ ] Redeploy, then open every page in section 1 on the **live domain** and confirm your details appear.

## 3. Decide (business promises)

| Decision | Current default | Where to change it |
|---|---|---|
| Refund window for the unused balance | 30 days, pro rata at the package per-client price (nothing used = full refund) | `REFUND_TERMS.unusedRefundDays` |
| Partially used package | The unused part is refundable within the window; after it the balance stays with no expiry | Text in `/refund-policy`, section 3 |
| Time to review a refund request | 3 business days | `REFUND_TERMS.reviewBusinessDays` |
| Time for the money to arrive | 7–14 business days | `REFUND_TERMS.payoutBusinessDays` |

Then have an Egyptian lawyer read the policies once, ideally for Law 151/2020 (personal data) and Law 181/2018 (consumer protection). The "draft" banner was removed so reviewers see final policies, but that doesn't replace a legal review.

## 4. Documents (individual)

These are what payment providers in Egypt usually ask individuals for. **Confirm the exact list with Paymob.**

- [ ] National ID (front and back), valid.
- [ ] An Egyptian bank account in **your own name**, plus an account confirmation (bank letter or statement with the IBAN). The name must match the ID.
- [ ] A selfie or video identity check, if Paymob asks for one.
- [ ] Possibly a **tax card or tax registration number**. Several sources say individuals are often asked for one. Registering as a freelancer or sole trader with the Tax Authority is free and quick. Ask Paymob whether they require it for your volume.
- [ ] A short description of the business: "subscription-free SaaS selling prepaid packages for B2B lead discovery in Egypt". Have expected monthly volume and average ticket ready (your package prices).

## 5. Website checks reviewers commonly make

- [ ] The site is live on a real domain with **HTTPS**, not localhost or a preview URL.
- [ ] Prices are public in **EGP** (`/pricing`), with clear package contents.
- [ ] Terms, privacy, refund and delivery policies are linked from the footer of every page.
- [ ] Contact details are real and identical on the contact page, the footer and the Paymob form.
- [ ] The business described on the site matches the category you choose with Paymob.
- [ ] No fake claims: no invented customer logos, testimonials, counters or "verified" badges. The site already avoids these.
- [ ] A test account Paymob can use to see the purchase flow, if they ask.
- [ ] **Card logos (Visa, Mastercard, Meeza) only after approval.** Paymob will tell you which methods are enabled.

## 6. Ask Paymob

- Is an individual account (national ID only) enough for card payments on a website, or do I need a tax card or commercial register?
- Which payment methods are available to individuals: cards, wallets, Meeza, ValU, Fawry reference?
- Fees for my category, and the payout schedule to my bank account.
- Monthly or per-transaction limits for individual accounts.
- Is "B2B lead data / SaaS" an accepted business category?
- Do you require 3-D Secure, and do you support refunds through the API?

## 7. Integration (built, off by default)

Code: `server/payments/paymob.ts`, `app/api/checkout/paymob`, `app/api/payments/paymob/webhook`, card option on `/dashboard/credits`, card status on `/dashboard/billing/[id]`.

- [x] Intention API (`POST {base}/v1/intention/`, `Authorization: Token <secret>`, amount in cents, `special_reference` = order reference) → Unified Checkout redirect. Secret key server-side only.
- [x] Webhook: HMAC-SHA512 over the 20 documented fields, deduped by `PaymentEvent`, amount/currency/success checked, then the same exactly-once settlement as a manual approval (credits, library access, plan launch).
- [x] The redirect back never marks anything paid; the billing page polls the order.
- [ ] **To go live:** set `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`, `PAYMOB_HMAC_SECRET`, `PAYMOB_INTEGRATION_IDS`; register `https://<domain>/api/payments/paymob/webhook` as the transaction processed callback; turn on «الدفع بالكارت» in `/admin/settings`; run one **sandbox** payment end to end.
- [ ] Unverified until sandbox: the minimum `billing_data` fields (we send `NA` placeholders where we have no data) and whether to add a server-side transaction re-query.
- [ ] Refunds through the Paymob refund API from the admin panel (not built).
- [ ] Add the approved payment-method logos to the pricing and checkout pages.

Sources (third-party except where marked): [Paymob developer docs (official)](https://developers.paymob.com/paymob-docs), [Paymob onboarding planner (official)](https://wizard.paymob.com/), [Paymob community: final step to go live](https://community.paymob.com/t/the-final-step-to-start-accepting-online-payments/62), [Paymob policy (official)](https://paymob.com/en/policy), [xPay: documents for payment processing in Egypt](https://xpay.app/blog/documents-needed-payment-processing-egypt), [PayAtlas: Egypt](https://payatlas.com/countries/egypt-eg).
