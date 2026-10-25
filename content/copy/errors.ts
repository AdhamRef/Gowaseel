/**
 * Customer-facing error/notice copy. Keys = AppError codes (server/errors.ts)
 * and SearchJob.errorCode values. Tone: say what happened, what it costs
 * (usually nothing), and what to do next.
 */
export const ERRORS: Record<string, string> = {
  // AppError codes
  UNAUTHENTICATED: "سجّل دخول الأول عشان تكمّل.",
  FORBIDDEN: "مش مسموحلك تعمل الخطوة دي.",
  NOT_FOUND: "مش لاقيين اللي بتدوّر عليه — ممكن يكون اتمسح.",
  VALIDATION_FAILED: "في بيانات محتاجة تتظبط — راجع الحقول المعلّمة.",
  RATE_LIMITED: "استنى شوية وجرّب تاني.",
  INSUFFICIENT_CREDITS: "رصيدك الحالي مش كافي للحملة دي. تقدر تختار باقة مناسبة وتكمّل من نفس المكان.",
  TRIAL_EXHAUSTED: "خلصت المعاينات المجانية في حسابك. اختار باقة وكمّل حملتك.",
  CHECKOUT_DISABLED: "الدفع متوقف مؤقتًا. تواصل معانا لو محتاج رصيد.",
  ORDER_EXPIRED: "الطلب ده انتهى. اعمل طلب جديد من صفحة الباقات.",
  AMOUNT_MISMATCH: "المبلغ المحوّل مش مطابق للطلب.",
  INVALID_FILE: "الملف مش صورة تحويل صالحة. ارفع سكرين شوت JPG أو PNG.",
  PROVIDER_UNAVAILABLE: "مصدر البيانات مش متاح دلوقتي. جرّب بعد شوية — مفيش أي خصم.",
  AI_UNAVAILABLE: "تحليلات الذكاء الاصطناعي مش متاحة دلوقتي. تقدر تكمّل بـ«بيانات فقط».",
  BUDGET_EXCEEDED: "وصلنا للحد المسموح حاليًا. جرّب بعد شوية.",
  EXPORT_NOT_ALLOWED: "باقتك الحالية مش شاملة التصدير.",
  EXPIRED: "الرابط انتهى. اعمله تاني.",
  INTERNAL: "حصلت مشكلة عندنا. جرّب تاني — ولو اتكررت كلّمنا.",
  // SearchJob.errorCode
  INSUFFICIENT_COVERAGE: "مفيش شركات مؤهلة كفاية في المنطقة/النوع ده حاليًا — بتدفع على اللي اتسلم بس والباقي رجعلك.",
  PROVIDER_ERROR: "مصدر البيانات واجه مشكلة. الرصيد اللي ماتستخدمش رجعلك.",
  FILTERS_TOO_STRICT: "الفلاتر ضيقة: راجعنا الحد الأقصى من الشركات في المصدر وده اللي طابق. الكريدت غير المستخدم رجعلك — جرّب تخفّف الفلاتر.",
  PROVIDER_BUSY: "مصدر البيانات مشغول دلوقتي — دي الشركات اللي اتجمعت، والرصيد اللي ماتستخدمش رجعلك.",
  TRIAL_USED: "المعاينة المجانية اتستخدمت قبل كده بنفس الإيميل. تقدر تختار باقة وتكمّل.",
  TRIAL_BUSY: "المعاينات المجانية النهارده خلصت. جرّب بكرة، أو اختار باقة وابدأ على طول.",
  TRIAL_UNAVAILABLE: "المعاينة المجانية مش متاحة حاليًا. تقدر تختار باقة وتبدأ حملتك على طول.",
  WORKER_ERROR: "حصلت مشكلة أثناء الحملة. الرصيد اللي ماتستخدمش رجعلك.",
  WORKER_TIMEOUT: "الحملة وقفت بشكل غير متوقع. الرصيد اللي ماتستخدمش رجعلك.",
  CANCELLED_BY_USER: "الحملة اتلغت بطلبك. الرصيد اللي ماتستخدمش رجعلك.",
  CANCELLED_BY_ADMIN: "الحملة اتلغت من الإدارة. الرصيد اللي ماتستخدمش رجعلك.",
}

export function errorText(code: string | null | undefined, fallback?: string | null) {
  return (code && ERRORS[code]) || fallback || ERRORS.INTERNAL
}
