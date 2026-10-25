import type { Locale } from "./quality"

/**
 * Campaign builder — contact requirements, advanced filters and research
 * depth. Arabic (default) and English share keys (tests enforce parity).
 * Every option says whether it EXCLUDES (hard), only ORDERS (preference), or
 * needs a SEPARATE CHECK — and nothing claims a check that may not run.
 */

const ar = {
  kind: { HARD: "شرط — بيستبعد", PREFERENCE: "تفضيل — ترتيب بس", CHECK: "فحص إضافي" },
  support: { SERVER: "من المصدر", LOCAL: "بيتطبق عندنا بعد الجلب", ENRICHMENT: "طلب منفصل بعد البحث", UNSUPPORTED: "مش متاح مع المصدر الحالي" },
  contact: {
    title: "وسائل التواصل المطلوبة",
    phone: "تليفون",
    phoneHint: "«لازم» = بتدفع بس على شركات ليها رقم. وجود رقم بتنسيق صحيح مش معناه إنه بيرد.",
    phoneRequired: "لازم يكون فيه تليفون",
    website: "موقع إلكتروني",
    websiteHint: "«شرط» بيستبعد اللي من غير موقع؛ «تفضيل» بيقدّم اللي ليها موقع في الترتيب بس. وجود رابط مش دليل إن النشاط شغال.",
    websiteAny: "مش مهم",
    websitePrefer: "تفضيل",
    websiteRequire: "شرط",
    email: "إيميل",
    emailUnavailable: "المصدر الحالي مش بيرجّع إيميلات من غير إثراء مدفوع مش مفعّل — مش متاح كشرط.",
  },
  advanced: {
    title: "فلاتر متقدمة",
    active: "{n} مفعّلة",
    summary: "حالة النشاط، التقييم، الكلمات، وعمق البحث.",
    intro: "البيانات جاية من المصدر زي ما هي. الشرط بيستبعد الشركة لو المصدر قال إنها مش مطابقة؛ المعلومة الناقصة بتعتبر «مش معروفة» ومش بتستبعد إلا لو اخترت ده. التفضيل بيرتب بس.",
  },
  status: {
    label: "حالة النشاط",
    hint: "المقفولة نهائيًا حسب المصدر عمرها ما بتتسلّم. «شغالة بس» بيستبعد كمان الشركات اللي المصدر ما ذكرش حالتها — وده ممكن يقلل النتايج.",
    allowUnknown: "شغالة + حالة مش معروفة",
    operationalOnly: "شغالة بس",
    includeTemp: "ضيف المقفولة مؤقتًا",
  },
  activity: {
    label: "الأدلة على إن النشاط شغال",
    hint: "من حالة المصدر، وتاريخ آخر تقييم لو اتفحص، وفتح الموقع لو اتفحص. اللي أدلته أقل بيتسلّم في مجموعة «ثقة أقل» إلا لو اخترت مستوى أعلى.",
    any: "كل المستويات",
    medium: "متوسطة أو أقوى",
    high: "قوية بس",
  },
  rating: { label: "أقل تقييم", hint: "تقييم المصدر — مش دليل على جودة ولا إن النشاط شغال.", any: "أي تقييم", require: "شرط", prefer: "تفضيل" },
  reviews: { label: "أقل عدد تقييمات", hint: "عدد التقييمات مش دليل إن النشاط شغال دلوقتي.", any: "أي عدد" },
  verified: { label: "صفحة مستلمة من صاحبها", hint: "صاحب النشاط استلم صفحته على خرائط جوجل — مش تأكيد للتليفون أو الموقع.", any: "مش مهم", prefer: "تفضيل", require: "شرط" },
  include: { label: "لازم الاسم أو النوع يحتوي على", hint: "افصل بفاصلة. كلمة واحدة على الأقل.", placeholder: "مثلًا: أسنان" },
  exclude: { label: "استبعد أسماء أو أنواع", hint: "افصل بفاصلة. بيتطبق على الاسم ونوع النشاط.", placeholder: "مثلًا: كافيه، فرع" },
  unknown: { label: "استبعد الشركات اللي المعلومة دي مش معروفة عنها", hint: "من غير ده، المعلومة الناقصة بتعتبر «مش معروفة» والشركة بتفضل." },
  depth: {
    title: "عمق البحث",
    hint: "الأساسي = بيانات المصدر بس (من غير أي فحص). الفحوصات الإضافية اختيارية وبتتسجل نتيجتها وتاريخها في كل شركة.",
    basic: "أساسي: بيانات المصدر",
    review: "افحص تاريخ آخر تقييم",
    reviewHint: "طلب منفصل للمصدر للشركات اللي حالتها مش واضحة بس، لحد {max} شركة في الحملة. من غير كريدت إضافي، والحملة ممكن تاخد وقت أطول. لو الفحص فشل الشركة مش بتتشال.",
    website: "افحص إن الموقع بيفتح",
    websiteHint: "بنفتح الصفحة الرئيسية بطريقة آمنة. البطء أو الحماية بيتسجلوا «غير حاسم». من غير كريدت إضافي.",
    unavailable: "مش مفعّل حاليًا",
    emailEnrichment: "إيميلات وبيانات تواصل إضافية",
    emailEnrichmentNote: "إثراء مدفوع من المصدر — مش مفعّل.",
    updatedRange: "تاريخ آخر تحديث من المصدر",
    updatedRangeNote: "المصدر مش بيدّي تاريخ تحديث للنشاط.",
  },
  unsupportedWarning: "في اختيارات مش متاحة مع مصدر البيانات الحالي — شيلها عشان تقدر تبدأ.",
}

export type LeadFiltersDict = typeof ar

const en: LeadFiltersDict = {
  kind: { HARD: "Condition — excludes", PREFERENCE: "Preference — ordering only", CHECK: "Extra check" },
  support: { SERVER: "From the source", LOCAL: "Applied by us after fetching", ENRICHMENT: "Separate request after the search", UNSUPPORTED: "Not available with the current source" },
  contact: {
    title: "Required contact channels",
    phone: "Phone",
    phoneHint: "“Required” = you only pay for businesses with a number. A valid-format number does not mean it answers.",
    phoneRequired: "Phone required",
    website: "Website",
    websiteHint: "A condition excludes businesses without a website; a preference only ranks those with one first. A link is not proof the business operates.",
    websiteAny: "Doesn't matter",
    websitePrefer: "Preference",
    websiteRequire: "Condition",
    email: "Email",
    emailUnavailable: "The current source returns no emails without a paid enrichment that is not enabled — not available as a condition.",
  },
  advanced: {
    title: "Advanced filters",
    active: "{n} active",
    summary: "Business status, rating, keywords and research depth.",
    intro: "Data comes from the source as-is. A condition excludes a business only when the source says it fails; missing information counts as “unknown” and is kept unless you choose otherwise. A preference only orders results.",
  },
  status: {
    label: "Business status",
    hint: "Businesses the source lists as permanently closed are never delivered. “Operational only” also excludes businesses with no reported status — this can reduce results.",
    allowUnknown: "Operational + unknown status",
    operationalOnly: "Operational only",
    includeTemp: "Include temporarily closed",
  },
  activity: {
    label: "Evidence the business operates",
    hint: "From the source status, the latest review date if checked, and the website if checked. Weaker evidence is delivered in a “lower confidence” group unless you require more.",
    any: "Any level",
    medium: "Some evidence or stronger",
    high: "Strong evidence only",
  },
  rating: { label: "Minimum rating", hint: "The source's rating — not proof of quality or that the business operates.", any: "Any rating", require: "Condition", prefer: "Preference" },
  reviews: { label: "Minimum review count", hint: "Review count is not proof the business operates now.", any: "Any count" },
  verified: { label: "Owner-claimed listing", hint: "The owner claimed the Google Maps listing — not a phone or website verification.", any: "Doesn't matter", prefer: "Preference", require: "Condition" },
  include: { label: "Name or type must contain", hint: "Separate with commas. At least one word must match.", placeholder: "e.g. dental" },
  exclude: { label: "Exclude names or types", hint: "Separate with commas. Applied to the name and business type.", placeholder: "e.g. cafe, branch" },
  unknown: { label: "Exclude businesses where this information is unknown", hint: "Otherwise missing information counts as “unknown” and the business stays." },
  depth: {
    title: "Research depth",
    hint: "Basic = source data only (no checks). Extra checks are optional; each result and its date are recorded on the business.",
    basic: "Basic: source data",
    review: "Check the latest review date",
    reviewHint: "A separate source request, only for businesses with an unclear status, up to {max} per campaign. No extra credits; the campaign may take longer. A failed check never removes a business.",
    website: "Check that websites open",
    websiteHint: "We safely open the homepage. Slowness or protection is recorded as “inconclusive”. No extra credits.",
    unavailable: "Not enabled right now",
    emailEnrichment: "Emails and extra contact data",
    emailEnrichmentNote: "Paid source enrichment — not enabled.",
    updatedRange: "Source last-updated date",
    updatedRangeNote: "The source provides no business update date.",
  },
  unsupportedWarning: "Some choices are not available with the current data source — remove them to start.",
}

export const LEAD_FILTERS_I18N: Record<Locale, LeadFiltersDict> = { ar, en }
export const leadFiltersCopy = (locale: Locale = "ar") => LEAD_FILTERS_I18N[locale] ?? ar
