import { POLICY } from "./glossary"

/** Objection-handling FAQ (spec §7.10). Answers must stay true to the code. */
export interface FaqItem {
  id: string
  q: string
  a: string
  /** Answer without AI claims, used while AI analyses are unavailable. */
  aData?: string
  /** Where else this answer is useful (pricing page, preview, etc.). */
  also?: ("pricing" | "preview" | "payment")[]
}

export const FAQ: FaqItem[] = [
  {
    id: "intent",
    q: "هل الشركات دي أكيد محتاجة خدمتي؟",
    a: `لا. ${POLICY.noIntent} الاقتراح بيوضح إيه معلومة ملحوظة عن الشركة وإيه استنتاج من طبيعة نشاطها.`,
    aData: "لا. جوميكسو مش بيعرف مين ناوي يشتري، ومش بيوعدك بمبيعات. بيساعدك تلاقي شركات مناسبة لنشاطك ببيانات التواصل المتاحة، والبيع عليك.",
    also: ["preview"],
  },
  {
    id: "contacts",
    q: "هل كل شركة هيكون ليها رقم وإيميل؟",
    a: `${POLICY.dataVaries} وتقدر تشترط «لازم تليفون» عشان تدفع بس على شركات تقدر تكلمها.`,
    also: ["pricing", "preview"],
  },
  {
    id: "sending",
    q: "هل جوميكسو بيبعت الرسايل تلقائي؟",
    a: `لا. ${POLICY.noBulkSend} تقدر تنسخ الرسالة وتعدّلها، وتعلّم كل شركة «اتواصلت» أو «مهتم» عشان تتابع.`,
  },
  {
    id: "topup",
    q: "إزاي بشحن رصيدي؟",
    a: `بتختار باقة، وبيتعملك طلب بمبلغ محدد ورقم فودافون كاش. بتحوّل المبلغ وترفع صورة التحويل، وفريقنا بيراجع التحويل بنفسه وبعد الموافقة الباقة بتظهر في حسابك. ${POLICY.oneTime}`,
    also: ["pricing", "payment"],
  },
  {
    id: "failure",
    q: "إيه اللي بيحصل لو عملية البحث فشلت؟",
    a: `${POLICY.searchFailure} ${POLICY.aiFailure}`,
    aData: POLICY.searchFailure,
    also: ["pricing"],
  },
  {
    id: "expiry",
    q: "الرصيد بينتهي؟",
    a: `${POLICY.noExpiry} استخدمه في أي حملة وأي وقت.`,
    also: ["pricing"],
  },
  {
    id: "sources",
    q: "البيانات جاية منين؟ وحديثة؟",
    a: `${POLICY.sources} ممكن رقم يكون اتغيّر أو نشاط يكون قفل، وصيغة الرقم الصحيحة مش معناها إنه شغال.`,
  },
  {
    id: "try",
    q: "أقدر أجرب قبل ما أدفع؟",
    a: "أيوه. قبل التسجيل تقدر تجهّز حملتك وتشوف شكل النتيجة بمثال توضيحي. وبعد التسجيل عندك معاينة مجانية بنتايج حقيقية محدودة وبيانات تواصل مخفية جزئيًا.",
    also: ["pricing", "preview"],
  },
]
