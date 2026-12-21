/**
 * Customer-facing vocabulary. ONE Arabic term per concept, used on every page
 * (marketing, onboarding, app, emails). Phase 7 copy QA checks against this.
 *
 * Rule of thumb: talk about outcomes (شركات، فكرة بيع، رسالة) before
 * mechanics (كريدت، رصيد).
 */
export const BRAND = {
  ar: "جوميكسو",
  en: "Gomexo",
  category: "مساحة عمل للبحث عن عملاء من الشركات بمساعدة الذكاء الاصطناعي",
} as const

export interface Term {
  /** The only term to use in Arabic UI copy. */
  ar: string
  /** What it means, in one line (for tooltips / FAQ). */
  meaning: string
  /** Words NOT to use for this concept in customer-facing copy. */
  avoid: string[]
}

export const GLOSSARY = {
  campaign: { ar: "حملة", meaning: "بحث واحد عن نوع شركات في منطقة، ونتايجه وتحليلاته.", avoid: ["جدول", "طلب", "بحث (كاسم للنتيجة)", "Job"] },
  company: { ar: "شركة", meaning: "نشاط تجاري واحد في نتايج الحملة.", avoid: ["سجل", "صف", "ليد", "Lead"] },
  targetType: { ar: "نوع النشاط", meaning: "نوع الشركات اللي بتستهدفها (مطاعم، عيادات…).", avoid: ["التصنيف", "الكاتيجوري"] },
  area: { ar: "المنطقة", meaning: "المحافظة والمدينة والحي.", avoid: ["الجيو", "الموقع الجغرافي"] },
  contactData: { ar: "بيانات التواصل المتاحة", meaning: "اللي لقيناه فعلًا: تليفون، موقع، إيميل، عنوان — من غير تخمين.", avoid: ["بيانات مؤكدة", "داتا كاملة"] },
  offer: { ar: "اللي بتبيعه", meaning: "الخدمة أو المنتج اللي الحملة بتروّج له.", avoid: ["العرض التجاري", "Offer"] },
  opportunity: { ar: "فكرة البيع", meaning: "اقتراح من الذكاء الاصطناعي يربط اللي بتبيعه بطبيعة نشاط الشركة.", avoid: ["فرصة مؤكدة", "احتياج الشركة", "Insight"] },
  relevance: { ar: "ليه الشركة دي؟", meaning: "سبب منطقي إن خدمتك ممكن تكون مناسبة لنوع النشاط ده.", avoid: ["الشركة محتاجة", "مشكلة الشركة"] },
  opener: { ar: "رسالة البداية", meaning: "رسالة واتساب أو إيميل مقترحة تعدّلها وتبعتها بنفسك.", avoid: ["رسالة تلقائية", "إرسال تلقائي"] },
  observed: { ar: "معلومة ملحوظة", meaning: "حاجة موجودة فعلًا في بيانات الشركة أو موقعها.", avoid: ["حقيقة مؤكدة"] },
  inferred: { ar: "استنتاج من طبيعة النشاط", meaning: "توقع عام لنوع النشاط ده — مش معلومة عن الشركة نفسها.", avoid: ["تحليل الشركة"] },
  leadCredits: { ar: "رصيد الشركات", meaning: "كل شركة مؤهلة بتتسلملك بتاخد كريدت واحد.", avoid: ["نقاط", "عملات"] },
  aiCredits: { ar: "رصيد التحليلات", meaning: "كل شركة بتتحلل (فكرة بيع + رسالة) بتاخد تحليل واحد.", avoid: ["AI Credits"] },
  research: { ar: "بحث متعمق", meaning: "قراءة الموقع الرسمي للشركة عشان التحليل يبقى مبني على معلومات ملحوظة.", avoid: ["Deep research"] },
  preview: { ar: "معاينة مجانية", meaning: "نتايج حقيقية محدودة ببيانات تواصل مخفية جزئيًا.", avoid: ["تجربة مجانية كاملة", "Trial"] },
  example: { ar: "مثال توضيحي", meaning: "شكل النتيجة بأمثلة مش حقيقية — للشرح بس.", avoid: ["نتايج حقيقية", "عينة"] },
  package: { ar: "باقة", meaning: "رصيد شركات + تحليلات + بحث متعمق بتدفعه مرة واحدة.", avoid: ["اشتراك", "خطة شهرية"] },
  savedLead: { ar: "عميل محفوظ", meaning: "شركة علّمتها عشان تتابع معاها.", avoid: ["ليد محفوظ"] },
  profile: { ar: "ملف شركتك", meaning: "إنت بتبيع إيه ومين عميلك — بنستخدمه في كل حملة.", avoid: ["البروفايل", "الحساب التجاري"] },
} satisfies Record<string, Term>

/**
 * Facts every page may state, mirrored from the implementation. If the code
 * changes, change these — never write a policy claim directly in a page.
 */
export const POLICY = {
  chargeOnDelivery: "بتدفع بس على العملاء اللي اتسلمولك فعلًا — المكرر واللي مالوش بيانات تواصل (أو ناقصه التليفون أو الموقع اللي طلبته) مش بيتحسب.",
  reserveAndRelease: "بنحجز الحد الأقصى قبل الحملة، واللي ماتستخدمش بيرجع لرصيدك أوتوماتيك.",
  aiFailure: "لو خدمة الذكاء الاصطناعي وقفت، العملاء اللي اتجمعوا بيفضلوا محفوظين، ورصيد التحليلات اللي متسلمتش بيرجعلك.",
  searchFailure: "لو البحث فشل أو لقى عدد أقل، بتدفع على اللي اتسلم بس، والباقي بيرجع.",
  noExpiry: "الرصيد والتحليلات مش بينتهوا بمدة.",
  oneTime: "الباقة بتدفعها مرة واحدة — مفيش اشتراك ولا تجديد تلقائي.",
  manualPayment: "الدفع بتحويل فودافون كاش، وفريقنا بيراجع التحويل بنفسه قبل ما الباقة تتفعل.",
  noBulkSend: "جوميكسو مش بيبعت رسايل نيابة عنك — بيجهزلك الرسالة وإنت اللي بتبعتها.",
  noIntent: "جوميكسو مش بيعرف مين ناوي يشتري — بيساعدك تلاقي عملاء محتملين مناسبين ويقترح زاوية تبدأ بيها.",
  dataVaries: "بيانات التواصل بتختلف من عميل للتاني — بنعرض المتاح بس، من غير ما نخمّن الناقص.",
  sources: "البيانات بيانات أعمال عامة منشورة عن الأنشطة التجارية، ومع كل عميل التاريخ اللي جبناها فيه — ده تاريخ الجلب، مش مراجعة للبيانات.",
} as const
