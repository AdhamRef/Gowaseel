/**
 * Copy deck — the single source of customer-facing text for the conversion
 * funnel. Pages import from here instead of hard-coding strings.
 * Vocabulary: ./glossary (one term per concept). Facts: POLICY.
 */
export { BRAND, GLOSSARY, POLICY, type Term } from "./glossary"
export { HOME, HERO_LIST, HERO_SUB, HERO_VARIANTS, type HeroArm } from "./home"
export { INDUSTRIES, LANDING_INDUSTRIES, getIndustry, type Industry, type IndustryExample } from "./industries"
export { ONBOARDING } from "./onboarding"
export { PREVIEW } from "./preview"
export { PLAN } from "./plan"
export { PRICING } from "./pricing"
export { PAYMENT } from "./payment"
export { AUTH } from "./auth"
export { DASHBOARD, showTrialBalance } from "./dashboard"
export { EMPTY } from "./empty-states"
export { ERRORS, errorText } from "./errors"
export { FAQ, type FaqItem } from "./faq"
