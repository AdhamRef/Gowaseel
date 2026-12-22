/**
 * Seller audiences ("who is buying Gomexo"). Drives the industry landing
 * pages (/for/[slug]), homepage examples, onboarding presets and the labelled
 * illustrative preview. Targets must exist in server/taxonomy (category key)
 * or be plain keywords.
 *
 * Examples are ILLUSTRATIVE: generic business descriptions, never real names.
 */
export interface IndustryExample {
  /** What the seller sells (prefills «اللي بتبيعه»). */
  offer: string
  /** Target type: a taxonomy category key, or free-text keywords. */
  targetCategoryKey: string | null
  targetKeywords: string | null
  targetLabel: string
  governorateKey: string
  governorateLabel: string
  /** Illustrative company descriptor shown in previews (no real names). */
  sampleCompany: string
  relevance: string
  opportunity: string
  opener: string
}

export interface Industry {
  slug: string
  /** Seller label used in onboarding chips (the funnel stores it as the industry). */
  seller: string
  /** Public label for the footer and /for page titles (landing pages only; no «شركة»). */
  label?: string
  icon: "megaphone" | "camera" | "code" | "package" | "sparkles" | "briefcase"
  /** Landing page hero (v3): short lead + accent line, no sample clients. */
  heroLead?: string
  heroAccent?: string
  /** Segment-specific hero sub-headline (ad message match; copy.md §5). Falls back to HERO_SUB. */
  heroSub?: { data: string; ai?: string }
  /** Client types this seller usually sells to: one-tap chips that fill the hero type picker (taxonomy keys). */
  quickPicks?: string[]
  /** Landing page (ad message match; meta titles). */
  headline: string
  subheadline: string
  /** Versions without AI claims, used while AI analyses are unavailable. */
  headlineData?: string
  subheadlineData?: string
  problem: string
  benefits: string[]
  example: IndustryExample
  /** Show a dedicated landing page for this audience (initial ad campaigns). */
  landing: boolean
}

export const INDUSTRIES: Industry[] = [
  {
    slug: "marketing-agencies",
    label: "وكالات التسويق والإعلان",
    heroLead: "لوكالات التسويق والإعلان:",
    heroAccent: "عملاء جداد لخدماتك في أي محافظة.",
    heroSub: {
      data: "بتقدم سوشيال وإعلانات؟ اختار المطاعم أو العيادات أو المحلات في محافظتك، وخُد قايمتهم ببيانات تواصلهم.",
      ai: "بتقدم سوشيال وإعلانات؟ اختار المطاعم أو العيادات أو المحلات في محافظتك، وخُد قايمتهم ببيانات تواصلهم، ومع كل عميل رسالة أولى تعدّلها.",
    },
    quickPicks: ["restaurants", "clinics", "cafes", "beauty-salons"],
    seller: "شركة تسويق",
    icon: "megaphone",
    headline: "لوكالات التسويق: اعرف مين ممكن تعرض عليه خدماتك، وتبدأ الكلام بإيه.",
    subheadline: "اختار نوع العملاء والمنطقة — مطاعم، عيادات، محلات — وجوميكسو يجمعلك العملاء المحتملين ويقترح زاوية تسويق مناسبة لكل واحد.",
    headlineData: "لوكالات التسويق: اعرف مطاعم وعيادات ومحلات ممكن تعرض عليها خدماتك.",
    subheadlineData: "اختار نوع العملاء والمنطقة، وجوميكسو يجمعلك العملاء المحتملين ببيانات التواصل المتاحة لكل واحد، في حملة واحدة تتابع منها.",
    problem: "بدل ما تقلّب في الخرايط وتجمع أرقام مطاعم وعيادات واحدة واحدة، وتفكر في كل رسالة من الصفر.",
    benefits: [
      "مطاعم وعيادات ومحلات من المنطقة اللي تختارها، ببيانات التواصل المتاحة لكل واحد.",
      "سبب يربط خدمتك (سوشيال، إعلانات، تصوير) بنوع نشاط كل عميل.",
      "رسالة أولى تعدّلها بأسلوبك، بدل ما تكتب كل رسالة من الصفر.",
    ],
    example: {
      offer: "إدارة صفحات السوشيال ميديا والإعلانات الممولة",
      targetCategoryKey: "restaurants",
      targetKeywords: null,
      targetLabel: "مطاعم",
      governorateKey: "giza",
      governorateLabel: "الجيزة",
      sampleCompany: "مطعم مأكولات شرقية في الدقي",
      relevance: "المطاعم غالبًا بتعتمد على السوشيال ميديا في جذب الزباين المحليين وعروض التوصيل.",
      opportunity: "ممكن تعرض عليهم خطة محتوى شهرية وإعلانات موجهة لسكان المنطقة القريبة منهم.",
      opener: "أهلاً، إحنا شركة تسويق بنشتغل مع مطاعم في الجيزة على المحتوى والإعلانات. تحب أبعتلك فكرة سريعة ممكن تزوّد طلبات التوصيل عندكم؟",
    },
    landing: true,
  },
  {
    slug: "cctv-security",
    label: "كاميرات المراقبة والأمن",
    heroLead: "لكاميرات المراقبة والأمن:",
    heroAccent: "عملاء جداد لحلولك في أي محافظة.",
    heroSub: {
      data: "بتركّب كاميرات؟ اختار المخازن والمصانع والمحلات في منطقتك، وخُد قايمتهم ببيانات التواصل المتاحة.",
      ai: "بتركّب كاميرات؟ اختار المخازن والمصانع والمحلات في منطقتك، وخُد قايمتهم ببيانات التواصل المتاحة، ومع كل عميل رسالة أولى عن الأمان تناسب نشاطه.",
    },
    quickPicks: ["electronics-stores", "factories", "jewelry", "pharmacies"],
    seller: "شركة كاميرات مراقبة",
    icon: "camera",
    headline: "لموزعي كاميرات المراقبة: لاقي محلات ومخازن ومصانع في منطقتك، وابدأ بعرض مناسب لكل نشاط.",
    subheadline: "حدد نوع النشاط والمنطقة، وجوميكسو يجمعلك العملاء المحتملين ويقترح زاوية للكلام عن المراقبة والأمان حسب طبيعة كل نشاط.",
    headlineData: "لموزعي كاميرات المراقبة: لاقي محلات ومخازن ومصانع في منطقتك.",
    subheadlineData: "حدد نوع النشاط والمنطقة، وجوميكسو يجمعلك العملاء المحتملين ببيانات التواصل المتاحة لكل واحد.",
    problem: "اللف على المحلات أو تجميع أرقام من الإنترنت بياخد وقت، وكل نشاط محتاج كلام مختلف عن الأمان.",
    benefits: [
      "محلات ومخازن ومصانع في المنطقة اللي بتغطيها، ببيانات التواصل المتاحة.",
      "اقتراح زاوية مناسبة: مخزون، نقطة بيع، مدخل، أكتر من فرع…",
      "رسالة بداية بسؤال بسيط عن الوضع الحالي بدل عرض مباشر.",
    ],
    example: {
      offer: "تركيب وصيانة كاميرات المراقبة",
      targetCategoryKey: null,
      targetKeywords: "محلات إلكترونيات",
      targetLabel: "محلات إلكترونيات",
      governorateKey: "giza",
      governorateLabel: "الجيزة",
      sampleCompany: "محل موبايلات وإلكترونيات في فيصل",
      relevance: "محلات الإلكترونيات بتتعامل عادةً مع بضاعة عالية القيمة في مساحة صغيرة.",
      opportunity: "ممكن تقترح كاميرات بتغطي المخزن ونقطة البيع مع تسجيل يتراجع من الموبايل.",
      opener: "أهلاً، إحنا متخصصين في أنظمة المراقبة لمحلات الإلكترونيات. هل النظام الحالي عندكم مغطي المخزن ومنطقة البيع؟",
    },
    landing: true,
  },
  {
    slug: "software-companies",
    label: "البرمجة والمواقع والتطبيقات",
    heroLead: "للبرمجة والمواقع والتطبيقات:",
    heroAccent: "عملاء جداد لحلولك الرقمية.",
    heroSub: {
      data: "بتعمل مواقع أو سيستمات؟ اختار الأنشطة اللي محتاجاك، زي العيادات والمدارس ومكاتب العقارات، وخُد قايمتهم ببيانات تواصلهم.",
      ai: "بتعمل مواقع أو سيستمات؟ اختار الأنشطة اللي محتاجاك، زي العيادات والمدارس ومكاتب العقارات، وخُد قايمتهم ومع كل عميل رسالة أولى تربط منتجك بشغله.",
    },
    quickPicks: ["clinics", "schools", "real-estate", "gyms"],
    seller: "شركة برمجيات",
    icon: "code",
    headline: "لمطوري البرمجيات: اكتشف أنشطة ممكن تستفيد من حلولك الرقمية، وجهّز أول رسالة بسرعة.",
    subheadline: "عيادات، مدارس، مكاتب عقارات أو أي نشاط بتستهدفه — جوميكسو يجمعلك العملاء المحتملين ويقترح زاوية بتربط منتجك بطبيعة شغلهم.",
    headlineData: "لمطوري البرمجيات: اكتشف أنشطة ممكن تستفيد من حلولك الرقمية.",
    subheadlineData: "عيادات، مدارس، مكاتب عقارات أو أي نشاط بتستهدفه: جوميكسو يجمعلك العملاء المحتملين ببيانات التواصل المتاحة لكل واحد.",
    problem: "صعب تعرف تبدأ مع مين، وأصعب تكتب رسالة لكل نشاط توضّح ليه السيستم بتاعك يفرق معاهم.",
    benefits: [
      "قايمة عملاء من النوع اللي منتجك مناسب ليه، في المنطقة اللي تحددها.",
      "فكرة بيع بتربط منتجك (حجز، CRM، موقع…) بطريقة شغل النشاط.",
      "رسالة بداية مختصرة تفتح كلام، مش عرض بيع طويل.",
    ],
    example: {
      offer: "سيستم حجز مواعيد أونلاين مع تذكير بالواتساب",
      targetCategoryKey: "dental-clinics",
      targetKeywords: null,
      targetLabel: "عيادات أسنان",
      governorateKey: "cairo",
      governorateLabel: "القاهرة",
      sampleCompany: "عيادة أسنان في مدينة نصر",
      relevance: "عيادات الأسنان شغلها قايم على المواعيد، وأي موعد بيتلغي من غير تبليغ بيضيع وقت الدكتور.",
      opportunity: "ممكن تعرض حجز أونلاين مع رسائل تذكير بتقلل المواعيد اللي بتضيع.",
      opener: "أهلاً، إحنا بنعمل سيستم حجز وتذكير بالمواعيد لعيادات الأسنان. بتنظموا المواعيد حاليًا إزاي؟ ممكن أوريك فكرة في دقيقتين.",
    },
    landing: true,
  },
  {
    slug: "b2b-suppliers",
    label: "الموردين والموزعين",
    heroLead: "للموردين والموزعين:",
    heroAccent: "عملاء جداد في منطقة توزيعك.",
    heroSub: {
      data: "بتورّد أو بتوزّع؟ اختار المصانع أو المطاعم أو الصيدليات أو السوبر ماركت في منطقة توزيعك، وخُد قايمتهم ببيانات تواصلهم.",
      ai: "بتورّد أو بتوزّع؟ اختار المصانع أو المطاعم أو الصيدليات أو السوبر ماركت في منطقة توزيعك، وخُد قايمتهم ومع كل عميل رسالة أولى للمسؤول عن المشتريات.",
    },
    quickPicks: ["factories", "restaurants", "pharmacies", "supermarkets"],
    seller: "مورد منتجات للشركات",
    icon: "package",
    headline: "للموردين والموزعين: حدد القطاع والمنطقة، واجمع جهات تبدأ معاها البيع.",
    subheadline: "مصانع، مطاعم، صيدليات، سوبر ماركت — جوميكسو يجمعلك العملاء المحتملين في منطقة توزيعك، ويقترح زاوية مناسبة للي بتورّده.",
    subheadlineData: "مصانع، مطاعم، صيدليات، سوبر ماركت: جوميكسو يجمعلك العملاء المحتملين في منطقة توزيعك ببيانات التواصل المتاحة.",
    problem: "توسيع قاعدة العملاء في منطقة جديدة معناه أيام من البحث وتجميع أرقام وزيارات من غير ترتيب.",
    benefits: [
      "عملاء في منطقة التوزيع اللي تحددها، ببيانات التواصل المتاحة.",
      "زاوية بيع بتربط منتجك باستخدام النشاط ده ليه.",
      "رسالة بداية تفتح كلام مع المسؤول عن المشتريات.",
    ],
    example: {
      offer: "توريد خامات التغليف والكراتين المطبوعة",
      targetCategoryKey: "factories",
      targetKeywords: null,
      targetLabel: "مصانع",
      governorateKey: "sharqia",
      governorateLabel: "الشرقية",
      sampleCompany: "مصنع مواد غذائية في العاشر من رمضان",
      relevance: "مصانع المواد الغذائية بتحتاج تغليف بشكل مستمر مع كل دفعة إنتاج.",
      opportunity: "ممكن تعرض توريد كراتين مطبوعة بمواعيد ثابتة وأسعار حسب الكمية.",
      opener: "أهلاً، إحنا موردين خامات تغليف وكراتين مطبوعة للمصانع في العاشر. مين المسؤول عن المشتريات عندكم أقدر أبعتله عرض أسعار؟",
    },
    landing: true,
  },
  {
    slug: "service-businesses",
    seller: "شركة خدمات",
    icon: "sparkles",
    headline: "لمقدمي الخدمات: لاقي العملاء اللي ممكن تحتاج خدمتك في منطقتك.",
    subheadline: "نظافة، صيانة، تدريب، استشارات — حدد نوع العملاء والمنطقة، وجوميكسو يجهزلك قائمة وبداية كلام.",
    problem: "الوصول لشركات جديدة بيعتمد على المعارف أو البحث العشوائي، والوقت ده بييجي على حساب الشغل نفسه.",
    benefits: [
      "عملاء من النوع اللي بتخدمه في المنطقة اللي تحددها.",
      "فكرة بيع مناسبة لطبيعة كل نشاط.",
      "رسالة بداية جاهزة تعدّلها وتبعتها.",
    ],
    example: {
      offer: "خدمات النظافة الدورية للمكاتب والعيادات",
      targetCategoryKey: "clinics",
      targetKeywords: null,
      targetLabel: "عيادات",
      governorateKey: "cairo",
      governorateLabel: "القاهرة",
      sampleCompany: "مركز طبي في مصر الجديدة",
      relevance: "العيادات والمراكز الطبية بتحتاج مستوى نظافة ثابت كل يوم قدام المرضى.",
      opportunity: "ممكن تعرض عقد نظافة يومي أو أسبوعي بمواعيد قبل وبعد ساعات العمل.",
      opener: "أهلاً، إحنا شركة نظافة متخصصة في العيادات والمراكز الطبية. بتعتمدوا على شركة حاليًا ولا فريق داخلي؟",
    },
    landing: false,
  },
  {
    slug: "freelancers",
    seller: "فريلانسر",
    icon: "briefcase",
    headline: "للفريلانسرز: اعرف شركات ممكن تحتاج مهارتك وابدأ معاها بشكل احترافي.",
    subheadline: "تصميم، برمجة، كتابة محتوى — حدد نوع الشركات والمنطقة، وابدأ برسالة مناسبة لكل واحدة.",
    problem: "إنك تلاقي عملاء مباشرين بعيد عن المنصات بياخد وقت، ومش عارف تبدأ الكلام إزاي.",
    benefits: [
      "عملاء من النوع اللي شغلك مناسب ليه.",
      "فكرة تربط مهارتك بنشاط كل عميل.",
      "رسالة بداية قصيرة ومحترمة.",
    ],
    example: {
      offer: "تصميم هوية بصرية وبوستات للسوشيال ميديا",
      targetCategoryKey: "cafes",
      targetKeywords: null,
      targetLabel: "كافيهات",
      governorateKey: "alexandria",
      governorateLabel: "الإسكندرية",
      sampleCompany: "كافيه في سموحة",
      relevance: "الكافيهات بتعتمد على شكلها وصورها على السوشيال في جذب زباين جداد.",
      opportunity: "ممكن تعرض باقة بوستات شهرية بهوية ثابتة للمكان.",
      opener: "أهلاً، أنا مصمم بشتغل مع كافيهات على الهوية والبوستات. تحب أبعتلك نماذج من شغلي مع أماكن شبهكم؟",
    },
    landing: false,
  },
]

export const LANDING_INDUSTRIES = INDUSTRIES.filter((i) => i.landing)

export function getIndustry(slug: string | null | undefined) {
  return INDUSTRIES.find((i) => i.slug === slug) ?? null
}
