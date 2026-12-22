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
    phoneHint: "«لازم» = مش بيتخصم من رصيدك غير عملاء ليهم رقم. وجود رقم بتنسيق صحيح مش معناه إنه بيرد.",
    phoneRequired: "لازم يكون فيه تليفون",
    website: "موقع إلكتروني",
    websiteHint: "«شرط» بيستبعد اللي من غير موقع؛ «تفضيل» بيقدّم اللي ليها موقع في الترتيب بس. وجود رابط مش دليل إن النشاط شغال.",
    websiteAny: "مش مهم",
    websitePrefer: "الأفضل يكون ليها موقع",
    websiteRequire: "لازم يكون ليها موقع",
    websiteAnyHint: "بنسلّم العميل سواء ليه موقع أو لأ.",
    websitePreferHint: "اللي ليهم موقع بيظهروا الأول — مفيش عميل بيتشال.",
    websiteRequireHint: "بنسلّم بس العملاء اللي ليهم موقع — ممكن يقلل العدد.",
    email: "إيميل",
    emailUnavailable: "المصدر الحالي مش بيرجّع إيميلات من غير إثراء مدفوع مش مفعّل — مش متاح كشرط.",
  },
  advanced: {
    title: "فلاتر متقدمة",
    active: "{n} مفعّلة",
    summary: "حالة النشاط، التقييم، الكلمات، وعمق البحث.",
    intro: "البيانات جاية من المصدر زي ما هي. الشرط بيستبعد العميل لو المصدر قال إنه مش مطابق؛ المعلومة الناقصة بتعتبر «مش معروفة» ومش بتستبعد إلا لو اخترت ده. التفضيل بيرتب بس.",
  },
  status: {
    label: "حالة النشاط",
    hint: "المقفولة نهائيًا حسب المصدر عمرها ما بتتسلّم. «شغالة بس» بيستبعد كمان العملاء اللي المصدر ما ذكرش حالتهم — وده ممكن يقلل النتايج.",
    allowUnknown: "شغالة + حالة مش معروفة",
    operationalOnly: "شغالة بس",
    includeTemp: "ضيف المقفولة مؤقتًا",
    allowUnknownHint: "الشغالة + اللي المصدر ما ذكرش حالتها. أكتر نتايج.",
    operationalOnlyHint: "اللي المصدر قال إنها شغالة بس. نتايج أقل وأوضح.",
    includeTempHint: "كمان اللي المصدر قال إنها مقفولة مؤقتًا (تجديد، إجازة…).",
  },
  activity: {
    label: "الأدلة على إن النشاط شغال",
    hint: "من حالة المصدر، وتاريخ آخر تقييم لو اتفحص، وفتح الموقع لو اتفحص. اللي أدلته أقل بيتسلّم في مجموعة «ثقة أقل» إلا لو اخترت مستوى أعلى.",
    any: "كل المستويات",
    medium: "متوسطة أو أقوى",
    high: "قوية بس",
    anyHint: "كل العملاء؛ اللي أدلتهم أضعف بيتعلّموا «ثقة أقل».",
    mediumHint: "بنستبعد اللي مفيش عنها أدلة كفاية.",
    highHint: "أدلة قوية بس — نتايج أقل بكتير.",
  },
  rating: { label: "أقل تقييم", hint: "تقييم المصدر — مش دليل على جودة ولا إن النشاط شغال.", any: "أي تقييم", require: "استبعد الأقل تقييمًا", prefer: "رتّب بالتقييم بس", value: "{n} نجوم أو أكتر", clear: "امسح", requireHint: "بنستبعد اللي تقييمها أقل.", preferHint: "الأعلى تقييمًا الأول — مفيش استبعاد." },
  reviews: { label: "أقل عدد تقييمات", hint: "عدد التقييمات مش دليل إن النشاط شغال دلوقتي.", any: "أي عدد", value: "{n} تقييم أو أكتر" },
  verified: { label: "صفحة مستلمة من صاحبها", hint: "صاحب النشاط استلم صفحة نشاطه العامة — مش تأكيد للتليفون أو الموقع.", any: "مش مهم", prefer: "الأفضل تكون مستلمة", require: "لازم تكون مستلمة", anyHint: "مستلمة أو لأ.", preferHint: "المستلمة بتظهر الأول.", requireHint: "المستلمة بس — ممكن يقلل النتايج." },
  include: { label: "لازم الاسم أو النوع يحتوي على", hint: "اكتب كلمة واضغط Enter. يكفي إن كلمة واحدة منهم تطابق.", placeholder: "مثلًا: أسنان" },
  exclude: { label: "استبعد أسماء أو أنواع", hint: "اكتب كلمة واضغط Enter. بيتطبق على الاسم ونوع النشاط.", placeholder: "مثلًا: كافيه، فرع" },
  unknown: { label: "استبعد العملاء اللي المعلومة دي مش معروفة عنهم", hint: "من غير ده، المعلومة الناقصة بتعتبر «مش معروفة» والعميل بيفضل." },
  depth: {
    title: "عمق البحث",
    hint: "الأساسي = بيانات المصدر بس (من غير أي فحص). الفحوصات الإضافية اختيارية وبتتسجل نتيجتها وتاريخها في كل عميل.",
    basic: "أساسي: بيانات المصدر",
    review: "افحص تاريخ آخر تقييم",
    reviewHint: "طلب منفصل للمصدر للعملاء اللي حالتهم مش واضحة بس، لحد {max} عميل في الحملة. من غير رصيد إضافي، والحملة ممكن تاخد وقت أطول. لو الفحص فشل العميل مش بيتشال.",
    website: "افحص إن الموقع بيفتح",
    websiteHint: "بنفتح الصفحة الرئيسية بطريقة آمنة. البطء أو الحماية بيتسجلوا «غير حاسم». من غير رصيد إضافي.",
    unavailable: "مش مفعّل حاليًا",
    emailEnrichment: "إيميلات وبيانات تواصل إضافية",
    emailEnrichmentNote: "إثراء مدفوع من المصدر — مش مفعّل.",
    updatedRange: "فلترة بتاريخ تحديث النشاط عند المصدر",
    updatedRangeNote: "المصدر مش بيدّي التاريخ ده. التاريخ اللي بيظهر مع كل عميل هو تاريخ الجمع، مش تاريخ تحديث.",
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
    websitePrefer: "Website preferred",
    websiteRequire: "Website required",
    websiteAnyHint: "Delivered with or without a website.",
    websitePreferHint: "Businesses with a website come first — nothing is removed.",
    websiteRequireHint: "Only businesses with a website — may reduce results.",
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
    allowUnknownHint: "Operational plus those with no reported status. Most results.",
    operationalOnlyHint: "Only those the source lists as operational. Fewer, clearer results.",
    includeTempHint: "Also those listed as temporarily closed (renovation, holiday…).",
  },
  activity: {
    label: "Evidence the business operates",
    hint: "From the source status, the latest review date if checked, and the website if checked. Weaker evidence is delivered in a “lower confidence” group unless you require more.",
    any: "Any level",
    medium: "Some evidence or stronger",
    high: "Strong evidence only",
    anyHint: "All businesses; weaker evidence is marked “lower confidence”.",
    mediumHint: "Excludes businesses without enough evidence.",
    highHint: "Strong evidence only — far fewer results.",
  },
  rating: { label: "Minimum rating", hint: "The source's rating — not proof of quality or that the business operates.", any: "Any rating", require: "Exclude lower ratings", prefer: "Only rank by rating", value: "{n}+ stars", clear: "Clear", requireHint: "Excludes lower-rated businesses.", preferHint: "Highest rated first — nothing excluded." },
  reviews: { label: "Minimum review count", hint: "Review count is not proof the business operates now.", any: "Any count", value: "{n}+ reviews" },
  verified: { label: "Owner-claimed listing", hint: "The owner claimed the public business listing — not a phone or website verification.", any: "Doesn't matter", prefer: "Claimed preferred", require: "Claimed required", anyHint: "Claimed or not.", preferHint: "Claimed listings come first.", requireHint: "Claimed listings only — may reduce results." },
  include: { label: "Name or type must contain", hint: "Type a word and press Enter. One matching word is enough.", placeholder: "e.g. dental" },
  exclude: { label: "Exclude names or types", hint: "Type a word and press Enter. Applied to the name and business type.", placeholder: "e.g. cafe, branch" },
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
    updatedRange: "Filter by the source's business update date",
    updatedRangeNote: "The source provides no such date. The date shown on each business is the collection date, not an update date.",
  },
  unsupportedWarning: "Some choices are not available with the current data source — remove them to start.",
}

export const LEAD_FILTERS_I18N: Record<Locale, LeadFiltersDict> = { ar, en }
export const leadFiltersCopy = (locale: Locale = "ar") => LEAD_FILTERS_I18N[locale] ?? ar
