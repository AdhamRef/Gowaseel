# GOWASEL — COMPLETE CONVERSION, PSYCHOLOGICAL UX & COPYWRITING TRANSFORMATION

## YOUR ROLE

You are not acting as an ordinary frontend developer.

Act as a multidisciplinary team consisting of:

- Elite SaaS Conversion Rate Optimization Strategist
- Direct Response Copywriter
- Behavioral UX Designer
- Customer Psychology Researcher
- B2B Growth Marketer
- Product Designer
- Arabic Localization Specialist
- Senior Next.js Engineer
- Product Analytics Specialist

Your mission is to transform the ENTIRE existing Gowasel experience into a coherent, persuasive, conversion-focused SaaS.

This includes:

1. Marketing website.
2. Homepage.
3. Landing pages.
4. Registration and login.
5. Onboarding.
6. Campaign creation.
7. Results preview.
8. Pricing and packages.
9. Credit purchasing.
10. Manual payment.
11. Customer dashboard.
12. Empty states.
13. Loading states.
14. Upgrade prompts.
15. Post-purchase experience.
16. Retention and repeat-purchase flows.

**This is not a homepage redesign task. This is an end-to-end conversion architecture assignment.**

Implement the improvements in the actual existing codebase.

---

# 1. UNDERSTAND THE BUSINESS FIRST

Gowasel is an Egypt-first AI-assisted B2B prospecting SaaS.

Its customers are businesses and service providers who want to discover potential customers.

Examples:

- Marketing agencies targeting restaurants.
- Security camera installers targeting electronics stores.
- Software agencies targeting clinics.
- Packaging suppliers targeting manufacturers.
- Cleaning companies targeting offices.
- Freelancers targeting relevant businesses.

Gowasel allows a customer to:

1. Describe their business.
2. Specify what they sell.
3. Choose their target industries.
4. Select geographic locations.
5. Discover relevant businesses using available data providers.
6. Access available business contact information.
7. Receive AI-generated commercial opportunity suggestions.
8. Generate personalized outreach opening messages.
9. Export and organize their prospects.

The platform currently uses Yellow Pages Egypt and has an optional Outscraper integration.

It has an existing credit system and manual Vodafone Cash payment approval workflow.

Inspect the repository to understand what is actually implemented.

Do not advertise unavailable features as operational.

---

# 2. THE CENTRAL MARKETING INSIGHT

The customer does not want leads.

The customer wants more opportunities to sell.

The customer does not want an Excel file.

The customer wants to know:

- Who should I approach?
- Where can I find suitable businesses?
- Why might my service be relevant to them?
- How do I start the conversation?
- How much time will this save me?

Our marketing must communicate the transformation from:

"I don't know who to approach."

To:

"I have a relevant list of businesses and a practical starting point for contacting them."

### Core positioning

Gowasel should not be positioned as another generic scraper.

Position it as:

**An AI-assisted B2B prospecting workspace that helps customers move from searching for companies to preparing sales conversations.**

The AI does not predict actual buying intent.

Never claim that Gowasel knows which companies urgently need a service or are guaranteed to become customers.

---

# 3. PRIMARY BUSINESS OBJECTIVE

Optimize for:

**Profitable first purchases from genuinely interested customers.**

Secondary objectives:

- Completed onboarding.
- Campaign creation.
- Qualified registration.
- Payment initiation.
- Payment approval.
- First successful campaign.
- Repeat credit purchases.
- Customer satisfaction.

Do not optimize for registrations at the expense of actual paying customers.

Do not maximize conversion through deception, hidden limitations, fake urgency, or misleading claims.

We want persuasive, commercially effective, transparent marketing.

---

# 4. YOU HAVE FULL CREATIVE FREEDOM

You are authorized to:

- Rewrite every marketing headline.
- Rewrite all website copy.
- Rearrange homepage sections.
- Remove weak sections.
- Add new landing pages.
- Redesign onboarding.
- Change navigation hierarchy.
- Improve CTA placement.
- Redesign pricing presentation.
- Improve dashboard information architecture.
- Add contextual upgrade prompts.
- Introduce useful interactive previews.
- Improve empty states.
- Change the sequence of the conversion funnel.
- Introduce industry-specific landing pages.
- Redesign customer-facing pages where necessary.

You are NOT required to preserve existing marketing copy or existing page structures.

Treat the current website as an implementation foundation, not a creative constraint.

However:

- Preserve working backend functionality.
- Preserve authentication integrity.
- Preserve payment and credit accounting.
- Preserve user data.
- Do not make destructive database changes.
- Do not introduce misleading marketing claims.

If you identify a better conversion architecture than the one suggested below, use it and document your reasoning.

---

# 5. CUSTOMER PSYCHOLOGY

Design around the following psychological mechanisms.

## A. Problem Recognition

Help visitors recognize the practical cost of manually searching for potential customers.

Example:

"كل مرة بتدور فيها على عملاء من الصفر، بتضيّع وقت كان ممكن تقضيه في البيع نفسه."

Avoid unsupported numerical claims.

## B. Outcome Visualization

Show customers what they can actually obtain.

Not abstract AI illustrations.

Show realistic product interfaces containing:

- Business names.
- Available contact details.
- Opportunity suggestions.
- Personalized opening messages.

Use actual authorized demo data or clearly labeled illustrative examples.

## C. Reduced Cognitive Load

Each screen should answer one primary question.

Avoid overwhelming users with options.

Use progressive disclosure.

## D. Commitment Through Useful Progress

Allow visitors to start defining their campaign before requiring registration, where technically practical.

Save their progress.

Do not make them repeat answers after signing up.

## E. Value Before Payment

Demonstrate meaningful product value before asking for money.

For example:

- Show the campaign configuration.
- Show an available results count when genuinely known.
- Show a limited, clearly labeled preview.
- Demonstrate an AI outreach example.

Never fabricate live results.

## F. Loss Aversion Without Fake Scarcity

Show the practical opportunity cost of continuing manual research.

Do not use fake countdown timers, fabricated limited availability, or false stock indicators.

## G. Trust and Risk Reduction

Explain:

- What customers are purchasing.
- What is included.
- What AI can and cannot determine.
- What happens if a provider fails.
- How payment verification works.
- How credits are consumed.
- Whether unused credits expire.

Only state guarantees actually supported by the business.

## H. Contextual Personalization

A marketing agency should see examples relevant to marketing agencies.

A security camera business should see examples relevant to its industry.

Use the customer's onboarding answers to personalize subsequent screens.

Do not create fake personal insights.

---

# 6. THE RECOMMENDED CONVERSION FUNNEL

Implement or improve this journey:

```text
META AD / ORGANIC TRAFFIC
          ↓
RELEVANT LANDING PAGE
          ↓
INTERACTIVE CAMPAIGN BUILDER
          ↓
PERSONALIZED CAMPAIGN SUMMARY
          ↓
GENUINE VALUE PREVIEW
          ↓
ACCOUNT CREATION
          ↓
PACKAGE RECOMMENDATION
          ↓
PAYMENT
          ↓
ADMIN PAYMENT APPROVAL
          ↓
FIRST SUCCESSFUL CAMPAIGN
          ↓
RESULTS + OUTREACH MESSAGES
          ↓
CONTEXTUAL REPEAT PURCHASE
```

Do not rigidly follow this if the actual application architecture or user research suggests a better flow.

The fundamental principle is:

**Move the customer toward their desired outcome before introducing unnecessary administrative friction.**

---

# 7. HOMEPAGE — COMPLETE CONTENT DIRECTION

Build a homepage that tells a coherent sales story.

Do not simply stack generic SaaS feature sections.

Use the following content as strong starting material.

You may improve every headline, sentence, and section if your alternative is more compelling and accurate.

All final customer-facing copy should use natural, professional Egyptian Arabic.

Avoid overly formal Arabic and awkward literal translations from English.

## SECTION 1 — HERO

Recommended headline:

"بدل ما تفضل تدور على عملاء… اعرف مين ممكن تبدأ معاهم البيع."

Supporting headline:

"قولنا بتبيع إيه ومين عايز تستهدف، وجواسل يساعدك تلاقي شركات مناسبة، تجمع بيانات التواصل المتاحة، وتجهّز فكرة تبدأ بيها الكلام مع كل شركة."

Primary CTA:

"ابدأ دور على عملاء محتملين"

Alternative CTA:

"جهّز أول حملة ليك"

Secondary CTA:

"شوف جواسل بيشتغل إزاي"

Microcopy:

"حدد نشاطك، اختار عملاءك المستهدفين، وشوف شكل النتيجة قبل ما تختار باقتك."

Use a real product-oriented visual.

The hero must immediately answer:

1. What is Gowasel?
2. Who is it for?
3. What will I get?
4. What should I do next?

Do not lead with meaningless slogans like:

"Revolutionize Your Business With AI."

## SECTION 2 — PROBLEM RECOGNITION

Suggested headline:

"المشكلة مش إنك مش عارف تبيع… المشكلة إن الوصول للشركات المناسبة بياخد وقت."

Supporting content:

"تفتح Google Maps، تجمع أرقام، تنقلها في Excel، تدور على بيانات ناقصة، وبعد كل ده تقعد تفكر: أبدأ الكلام معاهم بإيه؟"

Transition:

"جواسل بيجمع خطوات البحث والتحضير في تجربة واحدة."

Use a visual comparison.

### Traditional workflow

بحث يدوي → تجميع بيانات → تنظيف القائمة → بحث إضافي → كتابة الرسائل.

### Gowasel workflow

حدد جمهورك → اكتشف الشركات → راجع الفرص المقترحة → ابدأ التواصل.

## SECTION 3 — INTERACTIVE PRODUCT DEMO

Headline:

"جرّب تقولنا بتبيع إيه."

Create an interactive miniature campaign builder directly on the homepage if practical.

Fields:

- Your business/service.
- Target industry.
- Target location.

Example:

"أنا شركة تسويق."

"عايز أستهدف مطاعم."

"في الجيزة."

CTA:

"شوف حملتك ممكن تبقى عاملة إزاي"

Do not launch expensive scraping or AI calls without appropriate cost controls.

Use a genuine preview when available, otherwise show a clearly labeled illustrative demonstration.

## SECTION 4 — THE PRODUCT DIFFERENCE

Headline:

"مش مجرد أسماء وأرقام."

Present three core benefits.

### 1. اكتشف شركات مناسبة

"حدد النشاط والمنطقة اللي بتستهدفها، وجواسل يساعدك تجمع الشركات المتاحة في نطاق بحثك."

### 2. افهم زاوية البيع

"مع التحليل بالذكاء الاصطناعي، شوف اقتراح عملي يربط خدمتك بطبيعة نشاط كل شركة."

### 3. ابدأ الكلام أسرع

"احصل على رسالة افتتاحية قابلة للتعديل، بدل ما تبدأ كتابة كل رسالة من الصفر."

Clearly distinguish available business facts from AI suggestions.

## SECTION 5 — BEFORE / AFTER

Headline:

"من قائمة شركات… لخطة تبدأ بيها التواصل."

Show the same business record in two states.

### Ordinary lead list

- Business name.
- Phone.
- Address.

### Gowasel prospecting result

- Business information.
- Commercial relevance.
- Suggested service angle.
- Personalized opening message.
- Available evidence.

This section must make the additional value tangible.

## SECTION 6 — INDUSTRY EXAMPLES

Headline:

"مهما كانت خدمتك، ابدأ من الشركات اللي تناسبها."

Examples:

**شركة تسويق**

استهدف مطاعم أو عيادات أو متاجر، وجهّز زاوية تواصل مناسبة لكل نشاط.

**شركة كاميرات مراقبة**

ابحث عن محلات ومخازن وشركات، واستخدم طبيعة نشاطهم لصياغة عرض مناسب.

**شركة برمجيات**

اكتشف أنشطة تجارية ممكن تعرض عليها حلولك الرقمية.

**مورد منتجات B2B**

حدد القطاع والمنطقة، واجمع جهات تواصل تساعدك تبدأ البيع.

Each example should lead to a preconfigured campaign flow.

## SECTION 7 — HOW IT WORKS

Headline:

"3 خطوات وتبدأ."

Step 1:

"قولنا بتبيع إيه."

Step 2:

"حدد الشركات اللي عايز توصلها."

Step 3:

"راجع النتائج، اختار زاوية البيع، وابدأ التواصل."

CTA:

"ابدأ أول حملة"

## SECTION 8 — PRODUCT PROOF

Show:

- Actual screenshots.
- A real campaign workflow.
- An actual lead details panel.
- A sample outreach suggestion.
- Transparent explanation of data sources.

Do not invent customer testimonials.

If verified testimonials or performance results exist in the repository, they may be used with appropriate context.

Otherwise, use product demonstration as the primary proof.

## SECTION 9 — PRICING

Headline:

"ابدأ بحملة على قد احتياجك."

Explain packages in terms of delivered value.

Suggested initial package presentation:

Starter — 299 EGP

Growth — 599 EGP

Pro — 999 EGP

Read actual package configuration from the application.

Do not hardcode these prices if the administrator has changed them.

Display:

- Lead allowance.
- AI insight allowance.
- Research allowance.
- Export capabilities.
- Payment method.

Emphasize outcomes and included usage rather than obscure credit terminology.

## SECTION 10 — OBJECTION HANDLING

Create a genuinely useful FAQ.

Suggested questions:

"هل الشركات دي أكيد محتاجة خدمتي؟"

Answer:

"لا، جواسل مش بيقدر يعرف نية الشراء. هو بيساعدك تلاقي شركات مناسبة لاستهدافك ويقترح زاوية تواصل بناءً على المعلومات المتاحة وطبيعة نشاطها."

"هل كل شركة هيكون ليها رقم وإيميل؟"

Answer:

"البيانات بتختلف حسب المصدر. هنعرض المعلومات المتاحة لكل شركة بوضوح، من غير ما نخترع بيانات ناقصة."

"هل جواسل بيبعت الرسائل تلقائي؟"

Explain the actual supported functionality.

"إزاي بشحن رصيدي؟"

Explain the real payment process.

"إيه اللي بيحصل لو عملية البحث فشلت؟"

Explain the actual credit protection behavior.

## SECTION 11 — FINAL CTA

Headline:

"الشركات اللي ممكن تستهدفها مش لازم تفضل تدور عليها واحدة واحدة."

Supporting copy:

"ابدأ بتحديد خدمتك وجمهورك المستهدف، وجهّز حملة تواصل منظمة بدل البحث العشوائي."

CTA:

"جهّز حملتك دلوقتي"

---

# 8. ONBOARDING — PSYCHOLOGICAL DESIGN

Redesign onboarding as a guided conversation, not a long administrative form.

The experience should feel like Gowasel is helping the customer prepare a sales campaign.

Recommended sequence:

### Screen 1

"خلينا نعرف نشاطك الأول."

Question:

"إنت بتبيع إيه؟"

Provide selectable examples and a custom input.

### Screen 2

"إيه أهم خدمة عايز تجيبلها عملاء دلوقتي؟"

Allow the customer to specify their priority offering.

### Screen 3

"مين الشركات اللي تحب تشتغل معاها؟"

Industry selection.

### Screen 4

"تحب تستهدف أنهي منطقة؟"

Governorate and city selection.

### Screen 5

"تمام، دي الحملة اللي هنجهزهالك."

Show a personalized summary.

Example:

"هنساعدك تبحث عن مطاعم في الجيزة، ونجهزلك بيانات التواصل المتاحة واقتراحات لبدء الكلام عن خدمات التسويق اللي بتقدمها."

CTA:

"شوف شكل النتائج"

### Onboarding principles

- One primary action per screen.
- Visible progress.
- Back navigation.
- Save progress.
- No unnecessary questions.
- No forced registration before it is genuinely needed.
- No repetitive forms.
- Contextual microcopy.
- Helpful defaults without making unsupported assumptions.

---

# 9. PREVIEW EXPERIENCE — THE CRITICAL CONVERSION MOMENT

This is one of the most important parts of the project.

Before the purchase decision, the customer should understand exactly what the product delivers.

Create a campaign preview experience.

Potential components:

- Campaign summary.
- Target industry.
- Target geography.
- Sample lead layout.
- AI opportunity example.
- Outreach message example.
- Clear explanation of what the purchased package unlocks.

When showing real search results, use only actual retrieved information.

If no live data has been retrieved, use a clearly labeled demo example.

Do not fabricate live result counts.

Do not pretend an AI analysis has researched a specific company when it has not.

The preview should naturally create the desire to continue.

Suggested CTA:

"كمّل حملتك وشوف النتائج"

Avoid aggressive copy such as:

"ادفع فوراً قبل ما تضيع الفرصة."

---

# 10. PRICING & PURCHASE PSYCHOLOGY

Redesign pricing around customer goals.

Do not simply display:

"Buy 100 Credits."

Instead, explain what a package enables.

Example:

"مناسبة لو عايز تبدأ تستهدف مجموعة صغيرة من الشركات وتجرب طريقة التواصل."

For larger packages:

"مناسبة لو عندك أكتر من قطاع مستهدف وعايز تجهّز حملات أكبر."

Use a recommended package only when the recommendation is genuinely based on customer requirements.

If a customer requested 50 leads, show which package covers that request.

Clearly display:

- Total price.
- Included quantities.
- Any applicable limitations.
- Whether the payment is one-time or recurring.
- Credit expiration policy, if any.
- Payment verification requirements.

Do not add hidden fees.

Do not use deceptive preselected add-ons.

---

# 11. MANUAL VODAFONE CASH PAYMENT UX

The payment flow must feel professional and trustworthy.

Recommended sequence:

1. Customer chooses a package.
2. Customer sees an order summary.
3. Customer sees the exact payment amount.
4. Customer sees the configured Vodafone Cash number.
5. Customer transfers payment.
6. Customer submits the required payment details.
7. Customer receives a clear pending-verification status.
8. Administrator independently verifies the transfer.
9. Entitlements are granted only after approval.

### Suggested copy

Payment page:

"فاضل خطوة وتبدأ حملتك."

Pending status:

"وصلنا طلب تأكيد الدفع. هنراجع التحويل، وبمجرد الموافقة هتظهر باقتك في حسابك."

Do not claim that payment was confirmed before actual verification.

Do not fabricate an estimated approval time.

Make order status easily accessible.

Preserve the existing secure payment approval logic.

---

# 12. DASHBOARD CONVERSION DESIGN

The customer dashboard should not feel like an empty administrative panel.

It should continuously guide users toward the next useful action.

### New user

"جاهز تبدأ تدور على شركات تناسب خدمتك؟"

CTA:

"جهّز أول حملة"

### User with available credits

"رصيدك جاهز. اختار القطاع والمنطقة وابدأ حملة جديدة."

### User with completed campaign

Show:

- Campaign results.
- Available contacts.
- Saved prospects.
- Suggested outreach messages.
- Export action.
- Next recommended action.

### User with insufficient credits

Explain the exact requirement.

Show a relevant package recommendation.

Avoid interrupting users with upgrade prompts when they are performing unrelated actions.

### Returning customer

Allow users to repeat a previous campaign with different targeting.

Example:

"جرّبت تستهدف مطاعم في القاهرة؟ ممكن تبدأ حملة جديدة لنفس الخدمة في الجيزة."

Do not imply that additional purchases guarantee additional sales.

---

# 13. MICROCOPY SYSTEM

Rewrite every important micro-interaction.

This includes:

- Buttons.
- Form placeholders.
- Validation messages.
- Empty states.
- Loading states.
- Error messages.
- Confirmation dialogs.
- Success messages.
- Credit consumption explanations.
- Export messages.
- Payment status messages.

Examples:

Instead of:

"Submit"

Use:

"كمّل للخطوة اللي بعدها"

Instead of:

"No Data"

Use:

"لسه مفيش نتائج للحملة دي. جرّب توسّع المنطقة أو تختار نشاط قريب."

Instead of:

"Insufficient Balance"

Use:

"رصيدك الحالي مش كافي للحملة دي. تقدر تختار باقة مناسبة وتكمّل من نفس المكان."

Instead of:

"Processing"

Use real stage-based progress where supported:

"بنجمع الشركات المتاحة…"

"بنراجع النتائج المتكررة…"

"بنجهّز اقتراحات التواصل…"

Never fake progress percentages.

---

# 14. AD-TO-LANDING-PAGE MESSAGE MATCH

We plan to acquire customers through Meta advertising.

Build a structure that supports dedicated landing pages for different commercial audiences.

Examples:

- Marketing agencies.
- Software companies.
- CCTV installers.
- B2B suppliers.
- General service businesses.

Each landing page should have:

- A relevant headline.
- A relevant problem.
- A relevant product example.
- A relevant campaign-building CTA.
- The same truthful core product capabilities.

Do not create dozens of thin SEO pages.

Prioritize a few high-quality landing pages for the initial campaigns.

Preserve campaign attribution through the funnel using appropriate UTM parameters.

---

# 15. ANALYTICS & CONVERSION MEASUREMENT

Implement a measurable funnel.

Track meaningful events such as:

- landing_page_view
- primary_cta_click
- onboarding_started
- onboarding_step_completed
- campaign_configured
- preview_viewed
- registration_completed
- package_viewed
- package_selected
- payment_started
- payment_proof_submitted
- payment_approved
- first_campaign_completed
- first_export_completed
- repeat_purchase_completed

Track funnel abandonment.

Support Meta Pixel and Conversions API where appropriately configured, with deduplication and applicable privacy/consent requirements.

Do not report a submitted payment screenshot as a confirmed purchase.

The actual purchase conversion should be tied to approved payment.

Do not transmit sensitive contact lists or personal customer information unnecessarily.

### Key performance indicators

- Landing page → onboarding start.
- Onboarding start → completed campaign configuration.
- Preview → registration.
- Registration → payment initiation.
- Payment initiation → approved purchase.
- Approved purchase → first successful campaign.
- Cost per approved paying customer.
- Revenue per approved customer.
- Repeat purchase rate.

Create an internal analytics overview if compatible with the current application.

---

# 16. A/B TESTING STRATEGY

Design the website so major conversion hypotheses can be tested.

Initial experiments:

### Experiment A — Hero Positioning

Variant A:

"بدل ما تفضل تدور على عملاء… اعرف مين ممكن تبدأ معاهم البيع."

Variant B:

"قولنا بتبيع إيه، وجواسل يساعدك تلاقي شركات تستهدفها وتبدأ معاها الكلام."

### Experiment B — Primary CTA

Variant A:

"ابدأ دور على عملاء محتملين"

Variant B:

"جهّز أول حملة ليك"

### Experiment C — Funnel Order

Variant A:

Start campaign configuration before registration.

Variant B:

Register before campaign configuration.

### Experiment D — Pricing Presentation

Variant A:

Package-led pricing.

Variant B:

Recommend a package based on campaign requirements.

Implement an appropriate experiment structure without introducing unnecessary infrastructure.

Keep attribution consistent across sessions where practical.

Do not declare winners from tiny samples.

Measure approved paid conversions and contribution margin, not clicks alone.

---

# 17. CONTENT AND DESIGN QUALITY RULES

The entire experience must feel like one coherent premium SaaS.

Avoid:

- Generic AI-generated marketing language.
- Repetitive slogans.
- Fake testimonials.
- Fake company logos.
- Fabricated success metrics.
- Fake urgency.
- Unsupported promises.
- Excessive popups.
- Manipulative guilt-based copy.
- Too many competing CTAs.
- Unexplained credit systems.
- Long onboarding forms.
- Empty dashboards.
- Inconsistent Arabic terminology.

Prioritize:

- Clear value.
- Relevant examples.
- Strong information hierarchy.
- Visible product proof.
- Professional visual design.
- Low-friction navigation.
- Fast loading.
- Responsive mobile layouts.
- Excellent RTL.
- Accessible forms.
- Useful error recovery.
- Consistent CTAs.

---

# 18. IMPLEMENTATION PROCESS

Do not immediately start randomly rewriting components.

First, audit the entire customer journey.

Create:

`GOWASEL_CONVERSION_TRANSFORMATION.md`

Document:

1. Current website structure.
2. Current conversion funnel.
3. Existing friction points.
4. Missing trust elements.
5. Weak or generic copy.
6. Proposed new sitemap.
7. Proposed new funnel.
8. Homepage content architecture.
9. Onboarding architecture.
10. Pricing architecture.
11. Analytics events.
12. Implementation checklist.

Then implement the transformation.

### Implementation priorities

P0:

- Homepage.
- Primary CTA.
- Campaign onboarding.
- Preview.
- Registration continuity.
- Pricing.
- Payment flow.

P1:

- Dashboard.
- Empty states.
- Upgrade prompts.
- Industry landing pages.
- Analytics.

P2:

- A/B testing infrastructure.
- Retention improvements.
- Additional conversion experiments.

Do not stop after producing a strategy document.

Actually modify the existing application.

---

# 19. FINAL ACCEPTANCE TEST

Imagine a first-time visitor arrives from a Meta ad.

They own a marketing agency and want restaurant clients in Giza.

The experience should allow them to:

1. Immediately understand Gowasel's value.
2. Recognize that the product is relevant to their agency.
3. Start configuring a campaign.
4. Specify restaurants in Giza.
5. See a meaningful preview.
6. Understand the difference between raw leads and AI prospecting.
7. Register without losing progress.
8. Understand the recommended package.
9. Know exactly what they are purchasing.
10. Complete the existing payment process.
11. Track payment approval.
12. Access their campaign.
13. Receive useful results.
14. Understand how to use those results.
15. Have a logical reason to return and purchase again.

If any stage feels confusing, generic, unnecessary, or disconnected from the previous stage, redesign it.

---

# 20. YOUR FINAL MANDATE

You have complete creative authority over the customer-facing experience.

Do not treat my suggested copy as a rigid template.

Challenge weak ideas.

Improve the proposed flow.

Rewrite anything that can be stronger.

Use your combined expertise in behavioral UX, conversion strategy, B2B marketing, Arabic copywriting, and SaaS product design.

Your objective is to build a product experience where:

**Every screen makes the next useful action clearer, easier, and more desirable.**

The website should not merely describe Gowasel.

It should demonstrate Gowasel.

The onboarding should not merely collect information.

It should help the customer build their first prospecting campaign.

The pricing page should not merely sell credits.

It should explain the value the customer is unlocking.

The dashboard should not merely display data.

It should help the customer make progress toward contacting potential clients.

Implement the complete transformation and finish with:

- Before/after funnel comparison.
- List of redesigned pages.
- Final sitemap.
- Implemented copywriting changes.
- Implemented analytics events.
- Tests performed.
- Outstanding limitations.
- Recommended first A/B experiments.

**Build the strongest practical, transparent, conversion-oriented version of Gowasel that the existing product can genuinely deliver.**
