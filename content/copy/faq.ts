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
    q: "هل العملاء دول أكيد محتاجين خدمتي؟ وجوميكسو بيكلمهم بدالي؟",
    a: `لا للاتنين. ${POLICY.noIntent} الاقتراح بيوضح إيه معلومة ملحوظة وإيه استنتاج. ${POLICY.noBulkSend}`,
    aData: `لا للاتنين. جوميكسو مش بيعرف مين ناوي يشتري، ومش بيوعدك بمبيعات: بيلاقيلك عملاء محتملين مناسبين ببيانات التواصل المتاحة، والبيع عليك. ${POLICY.noBulkSend}`,
    also: ["preview"],
  },
  {
    id: "contacts",
    q: "هل كل عميل هيكون ليه رقم وإيميل؟",
    a: `${POLICY.dataVaries} وتقدر تشترط «لازم تليفون» عشان تدفع بس على عملاء تقدر تكلمهم.`,
    also: ["pricing", "preview"],
  },
  {
    id: "sending",
    q: "هل جوميكسو بيبعت الرسايل تلقائي؟",
    a: `لا. ${POLICY.noBulkSend} تقدر تنسخ الرسالة وتعدّلها، وتعلّم كل عميل «اتواصلت» أو «مهتم» عشان تتابع.`,
  },
  {
    id: "topup",
    q: "إزاي بدفع؟",
    a: "بتختار باقة، فيظهرلك المبلغ ورقم فودافون كاش. بتحوّل وترفع صورة التحويل، وفريقنا بيراجعه بنفسه، وبعد الموافقة الباقة بتظهر في حسابك.",
    also: ["pricing", "payment"],
  },
  {
    id: "failure",
    q: "لو العملاء اللي لقيتوهم أقل من رصيد باقتي؟",
    a: `${POLICY.searchFailure} ${POLICY.aiFailure}`,
    aData: POLICY.searchFailure,
    also: ["pricing"],
  },
  {
    id: "expiry",
    q: "الرصيد بينتهي؟ وفيه اشتراك شهري؟",
    a: `لا للاتنين. ${POLICY.noExpiry} ${POLICY.oneTime}`,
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
    a: "أيوه. قبل التسجيل بتجهّز خطة الاستهداف ببلاش. وبعد التسجيل عندك معاينة مجانية بنتايج حقيقية محدودة وبيانات تواصل مخفية جزئيًا.",
    also: ["pricing", "preview"],
  },
]
