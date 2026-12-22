/** Arabic words for the audit log and the activity list: the owner never reads a database model name. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  PAYMENT_APPROVED: "وافق على تحويل",
  PAYMENT_REJECTED: "رفض تحويل",
  PAYMENT_NEEDS_INFO: "طلب معلومات من العميل",
  PAYMENT_REMINDERS_SENT: "بعت تذكيرات بالتحويل",
  PROOF_SUBMITTED: "رفع صورة تحويل",
  SCREENSHOT_VIEWED: "فتح صورة تحويل",
  ORDER_CREATED: "عمل طلب دفع",
  ORDER_CANCELLED: "لغى طلب دفع",
  USER_REGISTERED: "عمل حساب جديد",
  USER_ACTIVE: "فعّل حساب",
  USER_SUSPENDED: "وقّف حساب",
  USER_DELETED: "مسح حساب",
  ACCOUNT_DATA_EXPORTED: "نزّل نسخة من بياناته",
  ACCOUNT_DELETED: "مسح حسابه",
  ONBOARDING_COMPLETED: "خلّص تجهيز الحساب",
  WHATSAPP_PREFERENCE_UPDATED: "غيّر موافقته على واتساب",
  TRIAL_CLAIMED: "أخد التجربة المجانية",
  CREDITS_ADJUSTED: "عدّل رصيد عملاء",
  ENROLLMENT_GRANTED: "فتح الكورس لعميل",
  ENROLLMENT_REVOKED: "سحب الكورس من عميل",
  JOB_CANCELLED_BY_ADMIN: "وقّف حملة",
  EXPORT_CREATED: "صدّر ملف",
  CONFIG_UPDATED: "عدّل الإعدادات",
  PROVIDER_UPDATED: "عدّل مصدر بيانات",
  POLICY_UPDATED: "عدّل قواعد اختيار المصدر",
  HEALTH_CHECK: "فحص مصدر بيانات",
  BENCHMARK_RUN: "شغّل اختبار مصادر",
  INVOICE_RECORDED: "سجّل فاتورة مصدر",
  AD_SPEND_ADDED: "سجّل صرف إعلانات",
  AD_SPEND_DELETED: "مسح صرف إعلانات",
  SUPPRESSION_ADDED: "ضاف رقم لقائمة الاستبعاد",
  LICENSED_IMPORT: "استورد بيانات مرخّصة",
  MERGE_MERGED: "دمج نشاطين مكررين",
  MERGE_KEPT_DISTINCT: "ساب نشاطين منفصلين",
  QUALITY_REVIEW_RECORDED: "سجّل مراجعة جودة",
  DATA_CENTER_GRANT: "فتح مركز البيانات لعميل",
  DATA_CENTER_REVOKE: "قفل مركز البيانات على عميل",
  DATA_CENTER_PLAN_GRANT: "مركز البيانات اتفتح مع الباقة",
  DATA_CENTER_PLAN_UPGRADE: "صلاحية مركز البيانات زادت مع الباقة",
  DATA_CENTER_TAKE: "أخد عملاء من مركز البيانات",
  DATA_CENTER_EXPORT: "صدّر من مركز البيانات",
}

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  PaymentOrder: "طلب دفع",
  ManualPaymentSubmission: "صورة تحويل",
  User: "حساب",
  AdminConfig: "إعدادات",
  CreditPackage: "باقة",
  Course: "كورس",
  CourseEnrollment: "اشتراك كورس",
  TrialClaim: "تجربة مجانية",
  SearchJob: "حملة",
  ExportJob: "ملف تصدير",
  SourceProvider: "مصدر بيانات",
  ProviderCostEvent: "تكلفة مصدر",
  ProviderRoutingPolicy: "قواعد اختيار المصدر",
  AdSpend: "صرف إعلانات",
  SuppressionEntry: "قائمة الاستبعاد",
  BusinessImport: "استيراد بيانات",
  BusinessMergeCandidate: "نشاط مكرر",
  LeadQualityReview: "مراجعة جودة",
  DataCenter: "مركز البيانات",
  DataCenterGrant: "صلاحية مركز البيانات",
}

export const auditActionLabel = (a: string) => AUDIT_ACTION_LABELS[a] ?? "إجراء تاني في النظام"
export const auditEntityLabel = (e: string) => AUDIT_ENTITY_LABELS[e] ?? "سجل تاني"

export type AuditTone = "success" | "warning" | "danger" | "info" | "neutral"

export function auditTone(action: string): AuditTone {
  if (/REJECT|DELETED|SUSPENDED|REVOKE/.test(action)) return "danger"
  if (/APPROVED|GRANT|REGISTERED|USER_ACTIVE/.test(action)) return "success"
  if (/NEEDS_INFO|PROOF_SUBMITTED|CANCELLED/.test(action)) return "warning"
  return "neutral"
}

/** Where an audit row leads, when the admin has a page for that record. */
export function auditHref(entity: string, entityId?: string | null): string | null {
  if (!entityId || !/^[a-f0-9]{24}$/.test(entityId)) return null
  if (entity === "PaymentOrder") return `/admin/payments/${entityId}`
  if (entity === "User") return `/admin/users/${entityId}`
  if (entity === "SearchJob") return `/admin/jobs/${entityId}`
  return null
}

/** Folds a run of the same action by the same person into one line, so opening six proofs does not fill the list. */
export function foldAudit<T extends { action: string; entity: string; byUser: { email: string } | null }>(items: readonly T[]): Array<T & { count: number }> {
  const out: Array<T & { count: number }> = []
  for (const a of items) {
    const last = out[out.length - 1]
    if (last && last.action === a.action && last.entity === a.entity && last.byUser?.email === a.byUser?.email) last.count++
    else out.push({ ...a, count: 1 })
  }
  return out
}
