import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { BRAND, ONBOARDING, getIndustry } from "@/content/copy"
import { PLANS } from "@/content/plans"
import { getCategory } from "@/server/taxonomy/categories"
import { getCity, getGovernorate } from "@/server/taxonomy/geo"
import { StartFlow, type StartSeed } from "@/components/funnel/start-flow"

export const metadata: Metadata = {
  title: ONBOARDING.title,
  description: `جهّز خطة استهداف مخصصة على ${BRAND.ar}: قولنا بتقدم إيه ولمين وفين، وشوف خطتك قبل ما تعمل حساب.`,
  alternates: { canonical: "/start" },
}

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined, max: number) => {
  const s = (Array.isArray(v) ? v[0] : v)?.trim().replace(/\s+/g, " ")
  return s ? s.slice(0, max) : null
}

/** Validate URL seeds (industry pages, ?q=, deep links) — anything unknown is dropped. */
function parseSeed(sp: SP): StartSeed {
  const industry = getIndustry(one(sp.industry, 60))?.slug ?? null
  const offer = one(sp.offer, 300) ?? one(sp.q, 300)
  const cat = one(sp.category, 64)
  const categoryKey = cat && getCategory(cat) ? cat : null
  const keywords = categoryKey ? null : one(sp.keywords, 120)
  const gov = one(sp.gov, 64)
  const governorateKey = gov && getGovernorate(gov) ? gov : null
  const city = one(sp.city, 64)
  const cityKey = governorateKey && city && getCity(governorateKey, city) ? city : null
  const plan = one(sp.plan, 24)
  const pkg = one(sp.package, 40)
  return { industry, offer: offer && offer.length >= 3 ? offer : null, categoryKey, keywords: keywords && keywords.length >= 2 ? keywords : null, governorateKey, cityKey, planId: plan && /^[a-f0-9]{24}$/.test(plan) ? plan : null, packageKey: PLANS.some((p) => p.key === pkg) ? pkg : null }
}

export default async function StartPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [sp, session] = await Promise.all([searchParams, getServerSession(authOptions)])
  return <StartFlow seed={parseSeed(sp)} signedIn={!!session?.user} />
}
