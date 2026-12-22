/**
 * Customer-facing error/notice copy. Keys = AppError codes (server/errors.ts)
 * and SearchJob.errorCode values. Tone: say what happened, what it costs
 * (usually nothing), and what to do next. One vocabulary: «عميل», «رصيد».
 */
export const ERRORS: Record<string, string> = {
  // AppError codes
  UNAUTHENTICATED: "سجّل دخولك الأول، وهترجع لنفس المكان.",
  FORBIDDEN: "الصفحة دي مش متاحة لحسابك.",
  NOT_FOUND: "مش لاقيين الصفحة دي. ممكن تكون اتمسحت أو الرابط ناقص.",
  VALIDATION_FAILED: "في خانة محتاجة تتظبط. بصّ على اللي متعلّم بالأحمر.",
  RATE_LIMITED: "استنى دقيقة وجرّب تاني.",
  INSUFFICIENT_CREDITS: "رصيدك مش مكفّي الحملة دي. زوّد رصيدك وكمّل من نفس المكان، اختياراتك محفوظة.",
  TRIAL_EXHAUSTED: "استخدمت المعاينة الببلاش. اختار رصيد وكمّل نفس الحملة.",
  CHECKOUT_DISABLED: "الدفع واقف مؤقتًا. كلّمنا واتساب لو محتاج رصيد دلوقتي.",
  ORDER_EXPIRED: "الطلب ده انتهى. اعمل طلب جديد، ولو كنت حوّلت كلّمنا برقم الطلب.",
  AMOUNT_MISMATCH: "المبلغ اللي اتحوّل مختلف عن مبلغ الطلب. كلّمنا برقم الطلب ونظبطها.",
  INVALID_FILE: "الملف ده مش صورة. ارفع سكرين شوت JPG أو PNG.",
  PROVIDER_UNAVAILABLE: "مش قادرين نجمع عملاء دلوقتي. جرّب كمان شوية، ومفيش أي خصم من رصيدك.",
  AI_UNAVAILABLE: "الرسايل الأولى مش متاحة دلوقتي. تقدر تكمّل الحملة من غير رسايل.",
  BUDGET_EXCEEDED: "وصلنا للحد المسموح النهارده. جرّب بعد شوية، ومفيش أي خصم.",
  EXPORT_NOT_ALLOWED: "التنزيل Excel مش متاح للحملة دي.",
  EXPIRED: "الرابط انتهى. اطلبه تاني.",
  INTERNAL: "حصلت مشكلة عندنا مش عندك. جرّب تاني، ولو اتكررت كلّمنا واتساب.",
  // SearchJob.errorCode
  INSUFFICIENT_COVERAGE: "لقينا عملاء أقل من المطلوب في النوع والمنطقة دي. مش بيتخصم من رصيدك غير اللي وصلك، والباقي رجع لرصيدك.",
  PROVIDER_ERROR: "الحملة وقفت قبل ما تخلص. اللي وصلك محفوظ، والرصيد اللي ما اتستخدمش رجعلك.",
  FILTERS_TOO_STRICT: "الشروط ضيقة على المنطقة دي. اللي لقيناه وصلك، والباقي رجع لرصيدك. جرّب تشيل شرط أو توسّع المنطقة.",
  PROVIDER_BUSY: "الضغط عالي دلوقتي. دول العملاء اللي اتجمعوا، والباقي رجع لرصيدك.",
  TRIAL_USED: "المعاينة الببلاش اتستخدمت قبل كده على الإيميل ده. اختار رصيد وكمّل.",
  TRIAL_BUSY: "معاينات النهارده خلصت. جرّب بكرة، أو اختار رصيد وابدأ على طول.",
  TRIAL_UNAVAILABLE: "المعاينة الببلاش مش متاحة دلوقتي. اختار رصيد وابدأ حملتك على طول.",
  WORKER_ERROR: "الحملة وقفت قبل ما تخلص. اللي وصلك محفوظ، والرصيد اللي ما اتستخدمش رجعلك.",
  WORKER_TIMEOUT: "الحملة وقفت قبل ما تخلص. اللي وصلك محفوظ، والرصيد اللي ما اتستخدمش رجعلك.",
  CANCELLED_BY_USER: "الحملة اتلغت بطلبك. الرصيد اللي ما اتستخدمش رجعلك.",
  CANCELLED_BY_ADMIN: "الحملة اتلغت من عندنا. الرصيد اللي ما اتستخدمش رجعلك.",
}

export function errorText(code: string | null | undefined, fallback?: string | null) {
  return (code && ERRORS[code]) || fallback || ERRORS.INTERNAL
}
