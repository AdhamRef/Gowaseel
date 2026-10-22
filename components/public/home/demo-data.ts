import type { InsightView, ResultRow } from "@/components/dashboard-app/shared"

/**
 * ILLUSTRATIVE data rendered with the real product components on marketing
 * pages. Generic business descriptors (no real names), masked phones, example
 * domains — always shown under a «بيانات توضيحية» label.
 */
const base = {
  businessUid: "demo",
  emails: [] as string[],
  socialLinks: [] as string[],
  visibility: "UNLOCKED" as const,
  attribution: null,
  fromCache: false,
  isDemo: false,
  lastCheckedAt: "2026-10-01T10:00:00.000Z",
  freshness: "RECENTLY_CHECKED" as const,
  status: "ACTIVE",
  deliveredAt: "2026-10-20T10:00:00.000Z",
  jobId: "demo",
}

function insight(id: string, relevance: string, opportunity: string, approach: string, opener: string): InsightView {
  return {
    id,
    opportunityAngle: opportunity,
    relevanceReason: relevance,
    suggestedService: "إدارة صفحات السوشيال ميديا والإعلانات",
    conversationAngle: approach,
    whatsappMessage: opener,
    whatsappSuggested: opener,
    emailSubject: null,
    emailOpening: null,
    emailSuggested: null,
    evidence: [
      { claim: "نوع النشاط: مطعم، والمنطقة: الجيزة", sourceUrl: null, evidenceType: "OBSERVED" },
      { claim: "المطاعم غالبًا بتعتمد على السوشيال ميديا في الوصول لزباين قريبين", sourceUrl: null, evidenceType: "INDUSTRY_INFERENCE" },
    ],
    limitations: ["الاقتراح مبني على طبيعة النشاط بشكل عام، مش على معلومات خاصة بالشركة دي."],
    insufficientEvidence: false,
    isMock: false,
    generatedAt: "2026-10-20T10:00:00.000Z",
  }
}

export const DEMO_ROWS: ResultRow[] = [
  {
    ...base,
    resultId: "d1",
    name: "مطعم مأكولات شرقية",
    category: "مطاعم",
    area: "الدقي، الجيزة",
    address: "شارع التحرير، الدقي",
    phones: ["010 •••• ••41"],
    website: "example-restaurant.com",
    fields: { phone: "AVAILABLE", website: "AVAILABLE", email: "MISSING", address: "AVAILABLE" },
    source: "Yellow Pages Egypt",
    coverageScore: 75,
    prospectStatus: "INTERESTED",
    insight: insight(
      "i1",
      "المطاعم غالبًا بتعتمد على السوشيال ميديا في جذب الزباين المحليين وعروض التوصيل.",
      "خطة محتوى شهرية وإعلانات موجهة لسكان المنطقة القريبة.",
      "اسأل بيعتمدوا على إيه حاليًا في طلبات التوصيل.",
      "أهلاً، إحنا شركة تسويق بنشتغل مع مطاعم في الجيزة على المحتوى والإعلانات. تحب أبعتلك فكرة سريعة ممكن تزوّد طلبات التوصيل عندكم؟",
    ),
  },
  {
    ...base,
    resultId: "d2",
    name: "كافيه ومخبوزات",
    category: "مطاعم",
    area: "المهندسين، الجيزة",
    address: null,
    phones: ["012 •••• ••08"],
    website: null,
    fields: { phone: "AVAILABLE", website: "MISSING", email: "MISSING", address: "MISSING" },
    source: "Yellow Pages Egypt",
    coverageScore: 40,
    prospectStatus: "CONTACTED",
    insight: insight(
      "i2",
      "الأماكن دي بتعتمد على شكلها وصورها في جذب زباين جداد.",
      "تصوير منيو وبوستات أسبوعية بهوية ثابتة.",
      "ابدأ بسؤال عن صفحتهم وإزاي بيعرضوا المنيو.",
      "أهلاً، إحنا بنساعد كافيهات في الجيزة يظهروا بشكل أحلى على السوشيال. تحب أبعتلك نماذج من شغلنا؟",
    ),
  },
  {
    ...base,
    resultId: "d3",
    name: "مطعم مشويات وتوصيل",
    category: "مطاعم",
    area: "فيصل، الجيزة",
    address: "شارع فيصل",
    phones: ["011 •••• ••73"],
    website: null,
    fields: { phone: "AVAILABLE", website: "MISSING", email: "MISSING", address: "AVAILABLE" },
    source: "Yellow Pages Egypt",
    coverageScore: 55,
    prospectStatus: "SAVED",
    insight: insight(
      "i3",
      "مطاعم التوصيل بتتنافس على نفس الزباين في المنطقة.",
      "إعلانات ممولة في نطاق التوصيل بعروض واضحة.",
      "اسأل عن نطاق التوصيل الحالي عندهم.",
      "أهلاً، إحنا بنعمل إعلانات لمطاعم التوصيل في فيصل والهرم. ممكن أعرف نطاق التوصيل عندكم عشان أقترح فكرة مناسبة؟",
    ),
  },
  {
    ...base,
    resultId: "d4",
    name: "مطعم أكل بيتي",
    category: "مطاعم",
    area: "الهرم، الجيزة",
    address: null,
    phones: [],
    website: "example-homefood.com",
    fields: { phone: "MISSING", website: "AVAILABLE", email: "MISSING", address: "MISSING" },
    source: "Yellow Pages Egypt",
    coverageScore: 35,
    prospectStatus: "NEW",
    insight: insight(
      "i4",
      "الأكل البيتي بيعتمد على الثقة والتوصية بين الناس.",
      "محتوى بيبيّن طريقة التحضير وآراء الزباين.",
      "اسأل عن القنوات اللي بيوصلوا منها لزباينهم.",
      "أهلاً، إحنا بنساعد مطاعم الأكل البيتي يوصلوا لزباين أكتر في الجيزة. تحب نتكلم عن فكرة محتوى بسيطة؟",
    ),
  },
]
