# Claude Code Master Prompt --- Turn Gomexo into a High-Converting SaaS Landing Page

> **Project:** https://gomexo.vercel.app/\
> **Primary objective:** Improve the existing Gomexo landing page to
> maximize qualified campaign starts and paid purchases, while making
> the page dramatically easier and faster to understand.\
> **Important:** Treat "10/10" and "highest conversion rate" as
> optimization goals, not guaranteed outcomes. Actual conversion
> improvements must be validated with analytics and experiments.

------------------------------------------------------------------------

## Your role

Act as a senior SaaS conversion-rate optimization (CRO) strategist, UX
writer, product marketer, and senior frontend engineer.

You are working inside the existing Gomexo codebase. Your job is to
audit, redesign, implement, and validate the landing page---not merely
provide recommendations or create a visual mockup.

Think like a visitor who has never heard of Gomexo. The visitor should
quickly understand:

1.  What Gomexo does.
2.  Who it is for.
3.  What practical outcome it helps them achieve.
4.  How the product works.
5.  What they receive and what they pay for.
6.  Why they should trust it.
7.  What to do next.

The page should feel clear, credible, modern, fast, and commercially
persuasive---not like a long sales article.

## Critical context about Gomexo

Gomexo is an Egyptian-market SaaS/product for finding potential business
customers/companies. The landing page is Arabic-first and targets people
and businesses that want to find companies they may be able to sell
their services or products to.

The existing page communicates propositions and features including
(verify each against the actual product and current code before
retaining or changing it):

-   Finding companies according to service/activity and target location.
-   Organizing results into campaigns.
-   Showing available company/contact information.
-   Pricing packages / credits or quantities.
-   Vodafone Cash as a payment option.
-   No recurring subscription.
-   Credit balance not expiring (if this is still accurate).
-   Charging only for qualifying companies actually delivered (verify
    the exact commercial rule).
-   Excluding duplicate or incomplete records from billing (verify exact
    definitions).
-   Explaining data sources and limitations.
-   No guarantee that a lead will become a sale.
-   No automatic messaging or outreach (if still accurate).

**Do not invent product capabilities, data volumes, accuracy rates,
customer results, testimonials, guarantees, integrations, or payment
policies.** Inspect the code and current page content. If a claim cannot
be verified, do not present it as fact. Flag it for the owner.

The existing page has a major suspected weakness: **too much text and
too much reading.** Reduce cognitive load and page length without
removing information necessary for trust, purchase confidence, or
legal/commercial clarity.

------------------------------------------------------------------------

# Part 1 --- Audit before changing anything

First inspect the complete project:

-   Framework, routing, components, styling system, fonts, icons,
    assets, and dependencies.
-   Current landing page structure and all responsive breakpoints.
-   Existing CTA destinations and the complete user journey as far as
    the repository allows.
-   Pricing logic and wording.
-   Any existing analytics, pixels, event tracking, or conversion
    instrumentation.
-   Existing SEO metadata and performance practices.
-   Existing product screenshots or assets that accurately represent the
    real application.

If browser tooling or screenshot tooling is available, inspect the live
page at `https://gomexo.vercel.app/` on desktop and mobile. Also inspect
the local implementation. Do not assume the live deployment and local
code are identical.

Before implementation, produce a concise internal audit covering:

1.  The five biggest conversion blockers.
2.  The five biggest trust blockers.
3.  The five biggest sources of unnecessary reading or cognitive load.
4.  Any inconsistencies between the landing page, pricing, and actual
    product flow.
5.  Any technical, mobile, accessibility, or performance issues.

Do not stop after the audit. Continue to implement the improvements.

------------------------------------------------------------------------

# Part 2 --- Conversion strategy

## The primary conversion

Identify the most valuable primary conversion from the existing product
flow. It will likely be one of:

-   Starting a campaign / entering the product flow.
-   Completing the campaign setup.
-   Purchasing a package.

Do not treat all button clicks as equal. Optimize the page to attract
qualified users who understand the offer and are likely to complete a
purchase---not just curious visitors who click a button.

Use one visually dominant primary CTA throughout the page. Secondary
actions should be visually quieter.

## The first-screen test

The first screen must communicate the core offer without requiring
scrolling.

Within approximately five seconds, a new visitor should be able to
answer:

-   What is Gomexo?
-   What can I do with it?
-   Is it relevant to me?
-   What happens if I click the CTA?

The hero must contain:

1.  A clear, specific headline focused on the visitor's desired outcome.
2.  One short supporting sentence explaining how Gomexo delivers that
    outcome.
3.  A primary CTA with a clear next step.
4.  A short reassurance line that removes a genuine purchase concern.
5.  A real product screenshot, accurate interface preview, or short
    demonstration if available.

Avoid vague slogans, exaggerated claims, and generic marketing language.

### Headline direction to test

Use this as a starting hypothesis, not mandatory final copy:

**"بدل ما تدور على عملاء بالساعات، اعثر على الشركات المناسبة لخدمتك."**

Supporting copy direction:

"حدد نشاط الشركات والمنطقة المستهدفة، وشوف الشركات المتاحة وبيانات
التواصل في حملة منظمة."

Possible CTA direction:

**"اكتشف الشركات المناسبة لخدمتك"**

Supporting reassurance:

"اعرف الشركات المتاحة وتكلفة حملتك قبل الدفع." --- only if the actual
flow supports this.

Write and compare at least three concise hero headline variations
internally. Select the strongest based on clarity, specificity,
credibility, and fit with the actual product. Do not make the hero
longer just to sound persuasive.

------------------------------------------------------------------------

# Part 3 --- Reduce reading and cognitive load

This is a top priority, not a cosmetic preference.

The current experience may ask visitors to read too much before they
understand or trust the product. Redesign the information architecture
so the page is scannable.

## Rules for concise copy

-   One section = one main message.
-   One headline = one idea.
-   Prefer short sentences and familiar Egyptian-market Arabic.
-   Use bullets only when they make information easier to scan.
-   Avoid repeating the same benefit in the hero, feature section,
    pricing section, FAQ, and final CTA.
-   Do not explain every edge case in the main sales narrative.
-   Move detailed explanations, definitions, and less-common concerns
    into a compact FAQ, tooltip, expandable disclosure, or a clearly
    labeled details area.
-   Keep essential pricing and billing conditions visible; do not hide
    material terms in an FAQ.
-   Replace long explanations with diagrams, short steps, screenshots,
    or visual comparisons where they genuinely improve understanding.
-   Avoid walls of text, oversized paragraphs, excessive badges, and too
    many competing callouts.
-   Do not remove information just to make the page shorter if doing so
    would create ambiguity or reduce trust.

## Suggested content budget

Use this as a guideline, not a rigid quota:

-   Hero: one headline, one short paragraph, one primary CTA, one
    reassurance line.
-   How it works: three short steps, ideally one sentence each.
-   Benefits: three to five strong benefits, not a catalogue of every
    feature.
-   Product proof: one convincing real screenshot or concise demo.
-   Pricing: clear packages and a short explanation of what is charged.
-   Trust: concise factual proof and transparent limitations.
-   FAQ: only the questions that materially affect purchase confidence.
-   Final CTA: one short reminder and the primary action.

A visitor should be able to understand the product by scanning headings,
visuals, and highlighted phrases without reading every word.

## Remove or consolidate

Look for repeated explanations about:

-   What the user receives.
-   How company data is collected.
-   What Gomexo does not guarantee.
-   What happens to duplicate or incomplete records.
-   How payment and credits work.

Explain each topic fully once in the most appropriate place. Later
sections may reference it briefly, but should not repeat the same
paragraph in different words.

------------------------------------------------------------------------

# Part 4 --- Recommended page structure

Reorganize the landing page around the visitor's decision process. Use
the following structure unless the actual product or user journey makes
a better structure obvious.

## 1. Header

-   Clear logo.
-   Minimal navigation.
-   One prominent CTA.
-   Avoid a crowded menu.
-   Ensure the header works well on mobile.
-   A sticky header is acceptable only if it does not consume too much
    screen space or obstruct content.

## 2. Hero

-   Outcome-led headline.
-   One-sentence explanation.
-   Primary CTA.
-   Short factual reassurance.
-   Accurate product preview / screenshot.

## 3. Immediate product understanding

Show how the product actually looks and works.

Use real application screenshots or a short demo captured from the
actual product. Do not create fake dashboard screenshots or imply that a
conceptual mockup is the live product.

Annotate only the most important areas, such as:

-   Search criteria.
-   Company results.
-   Available contact details.
-   Campaign or export workflow.

If real screenshots are unavailable, create a clean explanatory visual
using verified product information and label it appropriately. Do not
misrepresent it as a live screenshot.

## 4. How it works

Three simple steps, written in plain language.

For example, subject to actual workflow verification:

1.  حدد نوع الشركات والمنطقة.
2.  راجع الشركات المتاحة وبياناتها.
3.  استلم حملتك وابدأ التواصل بنفسك.

Do not claim a step exists if the product does not support it.

## 5. Benefits

Show only the strongest three to five benefits. Each should connect a
feature to a practical user outcome.

Avoid generic cards such as "easy to use", "fast", or "powerful" unless
supported by a specific explanation.

## 6. Trust and proof

Use real, verifiable evidence:

-   Actual testimonials with permission.
-   Real customer examples.
-   Genuine product screenshots.
-   Verifiable platform or delivery metrics.
-   Transparent explanations of data limitations.

If there is no genuine social proof yet, do not fabricate it. Instead,
build trust through product transparency, a real walkthrough, clear
pricing, and an honest explanation of what the user receives.

## 7. Pricing

Pricing must be exceptionally clear.

A visitor must understand:

-   What exactly they are buying.
-   Whether the displayed quantity means companies, credits, searches,
    or something else.
-   What qualifies as a billable delivered company.
-   Whether duplicates or incomplete records are excluded.
-   Whether credits expire.
-   Whether there is a recurring subscription.
-   How payment works.
-   What happens if a delivery contains fewer qualifying records than
    expected.

**Investigate and resolve any mismatch between package quantities and
the actual billing/delivery mechanism.** The page must never imply that
a user is guaranteed a specific number of valid contacts if that is not
the actual policy.

Use a concise comparison table or cards. Highlight the recommended
package only if there is a genuine business reason. Avoid fake
discounts, fake urgency, and misleading "most popular" labels.

## 8. FAQ

Keep only purchase-relevant questions. Use concise accordion answers.

Potential topics, subject to verification:

-   What exactly do I receive?
-   How are companies selected?
-   What contact information is included?
-   Do all companies include a phone number?
-   How are duplicates or incomplete records handled?
-   Do credits expire?
-   Is there a monthly subscription?
-   How do I pay?
-   Does Gomexo guarantee sales?
-   Does Gomexo contact companies on my behalf?

Do not repeat full sections in FAQ answers.

## 9. Final CTA

Repeat the primary CTA with one concise, benefit-led sentence. Do not
introduce new claims or a new competing action.

------------------------------------------------------------------------

# Part 5 --- Copywriting requirements

The page is primarily for an Egyptian audience.

Write natural, clear Arabic that feels trustworthy and professional to
Egyptian business owners, freelancers, agencies, and service providers.

-   Use Egyptian-friendly Arabic without excessive slang.
-   Be direct and specific.
-   Avoid inflated claims such as "ضاعف مبيعاتك فوراً", "عملاء مضمونون",
    or "أفضل منصة في مصر" unless independently substantiated.
-   Prefer concrete outcomes over feature jargon.
-   Keep terminology consistent throughout the page.
-   Explain technical terms in plain Arabic.
-   Avoid mixing English words into Arabic unnecessarily.
-   Keep CTA wording consistent so the user recognizes the same next
    step.

Do not overuse emojis, exclamation marks, or marketing clichés.

------------------------------------------------------------------------

# Part 6 --- Design and visual direction

Create a polished, trustworthy SaaS experience.

The design should communicate:

-   Reliability.
-   Simplicity.
-   Practical business value.
-   Transparency.
-   A real, functioning software product.

Preserve Gomexo's recognizable brand identity and existing design
language where appropriate. Do not arbitrarily replace the brand palette
or redesign the logo.

Improve:

-   Typography and Arabic readability.
-   Visual hierarchy.
-   Spacing and section rhythm.
-   CTA contrast and prominence.
-   Card consistency.
-   Product screenshot presentation.
-   Mobile layouts.
-   Contrast and accessibility.
-   Alignment and RTL behavior.

Avoid:

-   Excessive gradients.
-   Too many decorative blobs or floating elements.
-   Generic stock photos of people in offices.
-   Too many cards with identical visual weight.
-   Unnecessary animations.
-   Overly dense feature grids.
-   Tiny Arabic text.
-   Huge empty areas that push important content below the fold.
-   A page that looks like a generic AI-generated SaaS template.

Use motion sparingly. Respect `prefers-reduced-motion`.

## Arabic / RTL quality

Test the full page in RTL:

-   Correct text alignment and reading order.
-   Correct placement of icons, arrows, and directional indicators.
-   No broken mixed Arabic/English text.
-   Correct number and currency formatting.
-   No horizontal overflow.
-   Consistent Arabic font rendering.
-   Buttons and form controls should feel natural in RTL.

------------------------------------------------------------------------

# Part 7 --- Mobile-first conversion

A large share of visitors may arrive from mobile ads, social media, or
WhatsApp. Mobile is not a secondary adaptation.

Test at minimum:

-   360px wide.
-   390px wide.
-   430px wide.
-   Tablet.
-   Desktop.

On mobile:

-   Make the hero understandable without excessive scrolling.
-   Keep the main CTA easy to find and tap.
-   Use readable font sizes.
-   Avoid long paragraphs.
-   Stack pricing cards cleanly.
-   Make screenshots legible without forcing users to zoom.
-   Avoid sticky elements that cover content.
-   Ensure accordions and menus are easy to use.
-   Avoid layout shifts and horizontal scrolling.

Consider a mobile sticky CTA only if it improves usability and does not
obstruct content. It should disappear or adapt when the primary CTA is
already visible.

------------------------------------------------------------------------

# Part 8 --- CTA and funnel optimization

Inspect every CTA and verify its destination.

-   The primary CTA must lead to the correct existing campaign-start or
    onboarding flow.
-   Do not break authentication, campaign creation, checkout, or
    payment.
-   Use consistent CTA language.
-   Do not send visitors to a dead end or an unexplained sign-up wall.
-   If the visitor must create an account, make that clear before the
    click or at the relevant step.
-   Preserve query parameters and campaign attribution where applicable.
-   Ensure the journey works on mobile.

If the current flow has unnecessary steps, identify them and propose or
implement only safe improvements that do not change core business rules.

Do not invent a free trial, free sample, instant preview, or
no-card-required offer unless the product actually supports it.

------------------------------------------------------------------------

# Part 9 --- Analytics and measurement

Inspect the existing analytics setup before adding anything. Do not
install duplicate analytics tools or duplicate events.

If an analytics platform is already configured, instrument or verify
these events using the project's existing conventions:

-   `landing_view`
-   `hero_cta_click`
-   `primary_cta_click`
-   `pricing_view`
-   `pricing_cta_click`
-   `faq_expand`
-   `campaign_start`
-   `signup_complete` (if applicable)
-   `checkout_start`
-   `purchase_complete`

Use consistent event naming and avoid sending personally identifiable
information, phone numbers, email addresses, or sensitive campaign data
to analytics.

If analytics is not configured, do not secretly add a new vendor or
expose tracking without the appropriate configuration. Instead:

1.  Recommend the simplest suitable setup.
2.  Document the events and required environment variables.
3.  Keep the landing page functional without analytics configuration.

Track the funnel, not vanity metrics:

-   Landing page visits.
-   Primary CTA click-through rate.
-   Campaign-start rate.
-   Signup completion rate.
-   Checkout-start rate.
-   Purchase conversion rate.
-   Conversion by traffic source and device.
-   Drop-off at each funnel step.

Do not claim that a design change improved conversion unless actual
before/after data supports that conclusion.

------------------------------------------------------------------------

# Part 10 --- SEO, accessibility, and performance

Preserve and improve:

-   Semantic HTML.
-   One clear H1.
-   Logical heading hierarchy.
-   Descriptive page title and meta description in Arabic.
-   Open Graph metadata.
-   Image alt text.
-   Keyboard navigation.
-   Visible focus states.
-   Accessible button names.
-   Sufficient color contrast.
-   Correct language and direction metadata.
-   Responsive image sizing.
-   Lazy loading for below-the-fold media.
-   Optimized image formats.
-   Minimal unnecessary JavaScript.
-   No console errors.
-   No broken links.

Do not sacrifice loading speed for visual effects. Aim for strong Core
Web Vitals and good Lighthouse results, but do not fake or hardcode
performance scores.

------------------------------------------------------------------------

# Part 11 --- Implementation rules

1.  Work in the existing codebase and follow its architecture.
2.  Reuse existing components and dependencies where sensible.
3.  Do not rewrite unrelated application areas.
4.  Do not change backend business logic, pricing rules, payment
    behavior, authentication, or data collection without explicit
    necessity and clear documentation.
5.  Do not remove working functionality.
6.  Do not introduce fake data into production UI.
7.  Do not leave placeholder testimonials, fake metrics, or TODO copy in
    the finished page.
8.  Keep components maintainable and avoid a giant monolithic page
    component.
9.  Ensure all links, buttons, accordions, and menus actually work.
10. Avoid unnecessary dependencies.
11. Preserve existing deployment compatibility.
12. If a required product fact is unknown, use accurate neutral wording
    and list the question for the owner rather than guessing.

Before coding, briefly state your implementation plan. Then execute it.

------------------------------------------------------------------------

# Part 12 --- Validation checklist

After implementation, run the checks supported by the repository:

-   TypeScript checks.
-   Lint.
-   Build.
-   Existing tests.
-   Route checks.
-   Link and CTA destination checks.
-   Responsive visual inspection.
-   RTL inspection.
-   Browser console inspection if browser tooling is available.
-   Accessibility checks.
-   Lighthouse or equivalent performance checks if available.

Fix errors caused by your changes.

Manually verify that:

-   The hero communicates the offer immediately.
-   The page is substantially easier to scan.
-   Important purchase terms remain clear.
-   The primary CTA works.
-   Pricing is consistent with the actual billing model.
-   The page is usable on mobile.
-   No content is fabricated.
-   No existing product flow is broken.

If browser automation is available, take screenshots at mobile and
desktop sizes and inspect the rendered result---not just the code.

------------------------------------------------------------------------

# Part 13 --- A/B testing roadmap

Do not assume your first design is the highest-converting version.

After implementation, propose a prioritized experiment backlog. Start
with:

1.  Hero headline: outcome-focused vs. product-mechanism-focused.
2.  CTA wording.
3.  Product screenshot vs. short real product demo.
4.  Pricing section placement.
5.  Shorter page vs. current-length page.
6.  Trust proof placement.

For each experiment, specify:

-   Hypothesis.
-   One variable being tested.
-   Primary metric.
-   Guardrail metric.
-   What result would count as a win.

Do not run multiple overlapping tests that make results impossible to
interpret. Do not claim statistical significance without enough data.

------------------------------------------------------------------------

# Final deliverables

When finished, provide:

## A. Summary of changes

What you changed and why, grouped by conversion impact.

## B. Before/after structure

Show the old and new section order.

## C. Copy changes

Show the final hero headline, supporting text, CTA, and key section
headlines.

## D. Conversion improvements

Explain how the new design reduces confusion, reading effort, risk, and
friction.

## E. Technical validation

Report actual build, lint, type-check, test, responsive, and
accessibility results. Clearly distinguish checks you ran from checks
you could not run.

## F. Owner questions

List only facts you could not safely verify, especially: - Exact billing
definition. - Package quantity meaning. - Credit expiration. -
Duplicate/incomplete record policy. - Payment options. - Data source and
contact-data limitations. - Any genuine customer proof available.

## G. Experiment plan

Give the first three A/B tests to run once analytics and sufficient
traffic are available.

------------------------------------------------------------------------

# Definition of done

The work is complete only when:

-   A first-time visitor can understand Gomexo in seconds.
-   The page is significantly less exhausting to read.
-   The value proposition is specific and credible.
-   The actual product is demonstrated clearly.
-   Pricing and delivery terms are unambiguous.
-   Trust is built with real evidence, not invented claims.
-   The main CTA is obvious and works.
-   Mobile and RTL experiences are polished.
-   The existing application and purchase flow still work.
-   The project passes the relevant technical checks.

**Final instruction:** Be critical. Do not preserve weak copy or
sections merely because they already exist. But do not redesign for
visual novelty. Every section, sentence, visual, and interaction must
earn its place by helping the right visitor understand, trust, or buy
Gomexo.
