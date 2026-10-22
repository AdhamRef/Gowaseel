import type { Prisma, PrismaClient } from "@prisma/client"
import { DEFAULT_COURSE_SLUG } from "../course/service"
import { DEFAULT_POLICY_KEY } from "../providers/routing"

/**
 * Idempotent, CREATE-ONLY seed: never overwrites values an admin edited.
 * Safe to run against an existing database.
 */

const ALL_REGIONS = ["EG"]

export const PROVIDER_SEEDS: Prisma.SourceProviderCreateInput[] = [
  {
    key: "local_cache", adapterKey: "local_cache", name: "قاعدة جو واصل المرخّصة / الكاش المسموح", enabled: true, priority: 0,
    permittedUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"], rightsStatus: "APPROVED", rightsReviewedAt: new Date(),
    rightsNotes: "Serves only records whose evidence permits REUSE (owner-imported licensed data, permitted cache).",
    supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "EGP", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 200, rateLimitPerMinute: 0, timeoutMs: 10000, retryCount: 1, fallbackEligible: true,
  },
  {
    key: "demo", adapterKey: "demo", name: "بيانات تجريبية (Demo)", enabled: true, isDemo: true, priority: 900,
    permittedUses: ["DISPLAY", "EXPORT", "REUSE", "CACHE"], rightsStatus: "APPROVED", rightsReviewedAt: new Date(),
    rightsNotes: "Fictitious generated data. Must never be presented as real.",
    supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "EGP", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 50, rateLimitPerMinute: 0, timeoutMs: 5000, retryCount: 0, fallbackEligible: false,
  },
  {
    key: "outscraper", adapterKey: "outscraper", name: "Outscraper (Google Maps)", enabled: false, priority: 100,
    permittedUses: ["DISPLAY"], rightsStatus: "UNREVIEWED",
    rightsNotes: "NOT REVIEWED. Confirm Outscraper ToS + Google terms for storage/export/resale before enabling. Free mode (empty cost model): stays within the 500 free places/month; set a verified per-record price to go beyond.",
    credentialEnvVar: "OUTSCRAPER_API_KEY", supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    // Prices intentionally unset: configure verified vendor pricing in /admin/provider-costs.
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 100, rateLimitPerMinute: 20, timeoutMs: 120000, retryCount: 1,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
  {
    key: "apify", adapterKey: "apify", name: "Apify Google Maps crawler", enabled: false, priority: 200,
    permittedUses: ["DISPLAY"], rightsStatus: "UNREVIEWED",
    rightsNotes: "NOT REVIEWED. Verify actor terms, pay-per-event billing and Google terms before enabling.",
    credentialEnvVar: "APIFY_TOKEN", supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 100, rateLimitPerMinute: 5, timeoutMs: 240000, retryCount: 1,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
  {
    key: "google_places", adapterKey: "google_places", name: "Google Places API (رسمي — عرض فقط)", enabled: false, priority: 300,
    permittedUses: ["DISPLAY", "CACHE"], rightsStatus: "RESTRICTED",
    rightsNotes: "Google Maps Platform terms: display-only, attribution required, no export/resale; only Place IDs stored long-term.",
    credentialEnvVar: "GOOGLE_PLACES_API_KEY", supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 20, rateLimitPerMinute: 60, timeoutMs: 20000, retryCount: 2,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: false,
  },
  // ---- Free sources. Empty cost model = "free mode": the worker keeps usage
  // inside each vendor's free quota (see server/providers/freeTier.ts).
  {
    key: "osm_overpass", adapterKey: "osm_overpass", name: "OpenStreetMap (مجاني — بدون مفتاح)", enabled: false, priority: 50,
    permittedUses: ["DISPLAY", "EXPORT", "CACHE"], rightsStatus: "UNREVIEWED",
    rightsNotes: "ODbL 1.0: display/export allowed with attribution «© OpenStreetMap contributors». Share-alike applies to a public derivative database — review before REUSE. Public Overpass servers: keep volume low or self-host (OVERPASS_URL).",
    supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 100, rateLimitPerMinute: 2, timeoutMs: 45000, retryCount: 1,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
  {
    key: "geoapify", adapterKey: "geoapify", name: "Geoapify Places (مجاني حتى 3000 كريدت/يوم)", enabled: false, priority: 60,
    permittedUses: ["DISPLAY", "CACHE"], rightsStatus: "UNREVIEWED",
    rightsNotes: "OSM-based data under Geoapify terms; attribution «Powered by Geoapify · © OpenStreetMap contributors». Confirm storage/export terms before widening.",
    credentialEnvVar: "GEOAPIFY_API_KEY", supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 100, rateLimitPerMinute: 60, timeoutMs: 20000, retryCount: 2,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
  {
    key: "serpapi_maps", adapterKey: "serpapi_maps", name: "SerpApi — Google Maps (مجاني حتى 250 بحث/شهر)", enabled: false, priority: 70,
    permittedUses: ["DISPLAY"], rightsStatus: "UNREVIEWED",
    rightsNotes: "Scraped Google Maps results via SerpApi. Not a license to store/export Google content — display-only until reviewed.",
    credentialEnvVar: "SERPAPI_API_KEY", supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "USD", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 20, rateLimitPerMinute: 20, timeoutMs: 30000, retryCount: 1,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
  {
    key: "yellowpages_eg", adapterKey: "yellowpages_eg", name: "الصفحات الصفراء مصر (yellowpages.com.eg)", enabled: false, priority: 80,
    permittedUses: ["DISPLAY"], rightsStatus: "UNREVIEWED",
    rightsNotes: "Site T&C: content only for «personal, non-commercial or educational use»; any other use needs prior WRITTEN permission from Egypt Yellow Pages Ltd. Get that permission before commercial use/export. Scraper is polite: robots.txt, ≥700 ms between requests, 3,000 requests/day cap.",
    supportedIntents: ["INDIVIDUAL", "BUSINESS"], supportedCategories: ["*"], supportedRegions: ALL_REGIONS,
    currency: "EGP", costModel: {}, fxRateToEgp: 1, maxRecordsPerRequest: 20, rateLimitPerMinute: 4, timeoutMs: 90000, retryCount: 1,
    dailySpendCapEgp: 0, monthlySpendCapEgp: 0, maxSpendPerJobEgp: 0, fallbackEligible: true,
  },
]

// Phase 1 launch packages (owner's proposal) — editable in /admin/packages.
// 1 credit = 1 delivered lead at the default creditsPerRecord; AI insights
// are "included" = one per lead. NOT validated profitability.
export const PACKAGE_SEEDS = [
  { key: "starter", name: "Starter", description: "50 شركة + تحليل ورسالة تواصل لكل شركة", priceMinor: 29900, credits: 50, aiInsights: 50, deepResearch: 0, exportAllowed: true, sortOrder: 1 },
  { key: "growth", name: "Growth", description: "150 شركة + تحليلات ورسايل + 10 بحث متعمق", priceMinor: 59900, credits: 150, aiInsights: 150, deepResearch: 10, exportAllowed: true, sortOrder: 2 },
  { key: "pro", name: "Pro", description: "300 شركة + تحليلات ورسايل + 30 بحث متعمق", priceMinor: 99900, credits: 300, aiInsights: 300, deepResearch: 30, exportAllowed: true, sortOrder: 3 },
]

const SAMPLE_LESSON_BODY = `## ليه نبدأ بالمهارة مش بالقائمة؟

أغلب الناس بتبدأ بإنها تجمع أكبر عدد من الأرقام والإيميلات وبعدين تفكر هتقول إيه. النتيجة غالبًا رسايل عامة محدش بيرد عليها. الترتيب الصح:
**مهارة واضحة ← تموضع ← جهات مناسبة ← بحث ← تواصل.**

## ١. اكتب مهارتك في جملة واحدة

الصيغة: **"أنا بساعد [نوع الجهة] إنها [نتيجة ملموسة] عن طريق [مهارتك]."**

أمثلة توضيحية (مش قصص حقيقية):
- "بساعد المطاعم الصغيرة إنها تستقبل طلبات أكتر أونلاين عن طريق تصميم منيو رقمي وصفحات طلب بسيطة."
- "بساعد شركات البرمجيات الناشئة إنها تختبر منتجها قبل الإطلاق عن طريق اختبار يدوي منظّم (QA)."

لو مش قادر تكمل الجملة، يبقى محتاج تحدد مهارتك أكتر قبل ما تدوّر على أي جهة.

## ٢. حدد هدفك: وظيفة ولا عميل؟

ده فرق مهم ولازم يكون واضح من الأول:
- **مسار التوظيف/التدريب:** إنت بتدوّر على جهة ممكن تحتاج حد بمهارتك. اكتشاف شركة مش معناه إن عندها وظيفة فاضية — أي فرصة لازم تتأكد منها بنفسك من الجهة.
- **مسار الفريلانس/البيزنس:** إنت بتعرض خدمة على جهة ممكن تستفيد منها، وبتتكلم بلغة النتيجة والسعر والوقت.

نفس قائمة الجهات ممكن تخدم المسارين، بس طريقة البحث والرسالة مختلفة تمامًا.

## ٣. اختار "مين" قبل "كام"

بدل "عايز ١٠٠٠ شركة"، اسأل:
- أنهي نوع جهة بيستفيد فعلًا من مهارتي؟
- في أنهي منطقة أقدر أخدمهم أو أشتغل معاهم؟
- إيه العلامة اللي تخليني أعرف إن الجهة دي مناسبة؟ (مثلًا: عندها موقع قديم، أو بتعلن عن خدمة جديدة)

قائمة صغيرة ومناسبة (٢٠–٣٠ جهة) غالبًا أحسن من قائمة ضخمة عشوائية.

## ٤. احترم الناس وخصوصيتهم

- اتواصل بس على قنوات التواصل التجارية المعلنة للجهة.
- رسالة واحدة مخصصة أحسن من عشر رسايل منسوخة.
- لو حد قال "مش مهتم" أو طلب منك متتواصلش تاني، احترم ده فورًا.
- ممنوع الإرسال الجماعي العشوائي — ده مش بس مزعج، ده ممكن يضر سمعتك ويخالف شروط المنصات.`

export const COURSE_SEED = {
  slug: DEFAULT_COURSE_SLUG,
  title: "من المهارة للفرصة",
  subtitle: "إزاي تلاقي الجهات المناسبة وتتواصل معاها باحترافية — للتوظيف أو للعملاء",
  description:
    "كورس عملي بالعامية المصرية: تحدد مهارتك وتموضعك، تكتشف الجهات المناسبة، تبحث عنها، تتواصل باحترافية، تدير المحادثة، تقدم عرض واضح، وتتابع بدون إزعاج. الكورس مفيد لوحده من غير اشتراك في جو واصل. مفيش ضمان لوظيفة أو عميل — النتيجة بتعتمد على مهارتك ومجهودك والسوق.",
  priceMinor: 19900,
  includedCredits: 50,
  published: true,
  checkoutEnabled: true,
  instructorName: null as string | null,
  instructorBio: null as string | null,
}

export const MODULE_SEEDS: { title: string; description: string; track: string; lessons: { slug: string; title: string; summary: string; published?: boolean; isFreePreview?: boolean; body?: string; exercise?: string; checklist?: string[]; durationMin?: number }[] }[] = [
  {
    title: "١. المهارة والتموضع", description: "تحدد بتعرف تعمل إيه، لمين، وليه ده يهمهم.", track: "COMMON",
    lessons: [
      {
        slug: "skill-positioning", title: "حدد مهارتك وقيمتك قبل ما تدوّر", summary: "جملة التموضع، الفرق بين مسار التوظيف ومسار العملاء، واختيار الجهات المناسبة.",
        published: true, isFreePreview: true, durationMin: 15, body: SAMPLE_LESSON_BODY,
        exercise: "اكتب جملة التموضع بتاعتك بالصيغة: \"أنا بساعد [نوع الجهة] إنها [نتيجة] عن طريق [مهارتك]\"، وبعدين اكتب ٣ علامات تخليك تعرف إن الجهة مناسبة ليك.",
        checklist: ["كتبت جملة التموضع", "حددت المسار: توظيف ولا عملاء", "حددت نوع الجهة والمنطقة", "كتبت ٣ علامات للجهة المناسبة"],
      },
      { slug: "portfolio-proof", title: "تجهيز دليل على شغلك (بورتفوليو/أمثلة)", summary: "إزاي تعرض شغلك بشكل يقنع من غير مبالغة." },
    ],
  },
  { title: "٢. اكتشاف الجهات المناسبة", description: "استخدام البحث بالتصنيف والمنطقة لبناء قائمة صغيرة ومناسبة.", track: "COMMON", lessons: [
    { slug: "find-organizations", title: "بناء قائمة جهات مناسبة", summary: "التصنيف، المنطقة، وحجم القائمة المعقول." },
    { slug: "use-gowasel-search", title: "استخدام جو واصل للبحث (اختياري)", summary: "إزاي تستخدم الكريدت بذكاء وتقرأ اكتمال البيانات." },
  ] },
  { title: "٣. البحث عن الجهة قبل التواصل", description: "تعرف الجهة كويس قبل ما تبعت أي رسالة.", track: "COMMON", lessons: [
    { slug: "research-organization", title: "البحث عن الجهة في ١٠ دقايق", summary: "الموقع، الخدمات، الأخبار، ونقاط ممكن تساعد فيها." },
  ] },
  { title: "٤. التواصل المهني — مسار التوظيف والتدريب", description: "رسائل وطلبات تدريب/وظيفة بدون افتراض وجود وظيفة شاغرة.", track: "EMPLOYMENT", lessons: [
    { slug: "employment-outreach", title: "رسالة الاستفسار عن فرص العمل", summary: "تسأل باحترام من غير ما تفترض إن في وظيفة." },
  ] },
  { title: "٥. التواصل مع العملاء — مسار الفريلانس والبيزنس", description: "عرض الخدمة على جهات ممكن تستفيد منها.", track: "FREELANCE_BUSINESS", lessons: [
    { slug: "client-outreach", title: "أول رسالة لعميل محتمل", summary: "تخصيص الرسالة وربطها بنتيجة ملموسة." },
  ] },
  { title: "٦. المحادثة والرد", description: "التعامل مع الردود والأسئلة والاعتراضات.", track: "COMMON", lessons: [
    { slug: "handling-responses", title: "الرد على الأسئلة والاعتراضات", summary: "إزاي تكمل المحادثة باحترافية." },
  ] },
  { title: "٧. العرض والمتابعة", description: "عرض واضح ومتابعة من غير إزعاج.", track: "COMMON", lessons: [
    { slug: "offer", title: "كتابة عرض واضح", summary: "النطاق، السعر، والمدة." },
    { slug: "follow-up", title: "المتابعة المحترمة", summary: "إمتى تتابع وإمتى توقف." },
  ] },
  { title: "٨. التتبع والخصوصية ومكافحة السبام", description: "تنظيم شغلك واحترام خصوصية الناس.", track: "COMMON", lessons: [
    { slug: "tracking", title: "تتبع التواصل والفرص", summary: "جدول بسيط لمتابعة كل جهة." },
    { slug: "privacy-anti-spam", title: "الخصوصية ومكافحة السبام", summary: "القواعد اللي لازم تلتزم بيها." },
  ] },
]

export async function seedCatalog(prisma: PrismaClient) {
  const out = { providers: 0, packages: 0, course: false, lessons: 0, policy: false }
  for (const p of PROVIDER_SEEDS) {
    const exists = await prisma.sourceProvider.findUnique({ where: { key: p.key } })
    if (!exists) {
      await prisma.sourceProvider.create({ data: p })
      out.providers++
    }
  }
  const policy = await prisma.providerRoutingPolicy.findUnique({ where: { key: DEFAULT_POLICY_KEY } })
  if (!policy) {
    await prisma.providerRoutingPolicy.create({ data: { key: DEFAULT_POLICY_KEY, mode: "MANUAL_PRIMARY", primaryProviderKey: process.env.SOURCE_PROVIDER || "demo", fallbackChain: [], useCacheFirst: true } })
    out.policy = true
  }
  for (const pkg of PACKAGE_SEEDS) {
    const exists = await prisma.creditPackage.findUnique({ where: { key: pkg.key } })
    if (!exists) {
      await prisma.creditPackage.create({ data: { ...pkg, currency: "EGP", enabled: true } })
      out.packages++
    }
  }
  let course = await prisma.course.findUnique({ where: { slug: COURSE_SEED.slug } })
  if (!course) {
    course = await prisma.course.create({ data: COURSE_SEED })
    out.course = true
    for (const [mi, m] of MODULE_SEEDS.entries()) {
      const anyPublished = m.lessons.some((l) => l.published)
      const mod = await prisma.courseModule.create({ data: { courseId: course.id, title: m.title, description: m.description, track: m.track, order: mi + 1, published: anyPublished } })
      for (const [li, l] of m.lessons.entries()) {
        await prisma.lesson.create({
          data: {
            courseId: course.id, moduleId: mod.id, slug: l.slug, title: l.title, summary: l.summary, kind: "TEXT",
            body: l.body ?? null, exercise: l.exercise ?? null, checklist: l.checklist ?? [], durationMin: l.durationMin ?? null,
            order: li + 1, published: !!l.published, isFreePreview: !!l.isFreePreview,
          },
        })
        out.lessons++
      }
    }
  }
  return out
}
