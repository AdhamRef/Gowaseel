import { REFUND_TERMS } from "@/content/business"
import { POLICY } from "./glossary"

/** Help-centre topics (the FAQ filter chips on the landing page). */
export type FaqTopic = "payment" | "data" | "refund" | "privacy"

/** Objection-handling FAQ (spec §7.10; rewrites from .audit/reports/copy.md §6). Answers must stay true to the code. */
export interface FaqItem {
  id: string
  q: string
  a: string
  /** Answer without AI claims, used while AI analyses are unavailable. */
  aData?: string
  /** Answer while the free preview after signup is off (caps.trial false). */
  aNoTrial?: string
  /** Where else this answer is useful (pricing page, preview, etc.). */
  also?: ("pricing" | "preview" | "payment")[]
  /** Topic chip it shows under (landing help centre). */
  topic?: FaqTopic
}

export const FAQ: FaqItem[] = [
  {
    // Objection #1 for a manual wallet transfer to an unknown brand. Never names the wallet owner:
    // the recipient name is not confirmed yet (FUNNEL.md "Still open" 6). The name is shown by Vodafone Cash itself.
    id: "wallet",
    q: "ليه أحوّل فودافون كاش لموقع ماعرفوش؟",
    a: `سؤال في مكانه. الخطة ببلاش، فبتشوف هندوّر على مين وفين وبكام قبل ما تدفع جنيه. اسم صاحب المحفظة بيظهرلك في فودافون كاش قبل ما تأكد التحويل، وكل تحويل بيتراجع يدويًا قبل تفعيل رصيدك. ولو عندك أي شك، كلّم أدهم سليمان، صاحب جوميكسو، واتساب قبل ما تدفع. ولو ما استخدمتش رصيدك، تقدر تسترد تمنه خلال أول ${REFUND_TERMS.unusedRefundDays} يوم.`,
    also: ["pricing", "payment"],
    topic: "payment",
  },
  {
    id: "sheets",
    q: "ده زي شيتات الأرقام اللي بتتباع في الجروبات؟",
    a: "لأ. إنت اللي بتحدد نوع العملاء والمنطقة وشرط التواصل، ومع كل عميل مصدره وتاريخ جلبه، وبتتابع حالة كل واحد من حسابك. والمكرر واللي مالوش بيانات تواصل مش بيتحسب عليك.",
    topic: "data",
  },
  {
    id: "legal",
    q: "بتجيبوا البيانات منين، وينفع أتواصل معاهم؟",
    a: "جوميكسو بيجمع بيانات أعمال منشورة للعامة، زي اسم المحل وتليفونه وعنوانه. إنت اللي بتتواصل بنفسك، بشكل محترم وحسب سياسة الاستخدام المقبول. وأي صاحب نشاط يقدر يطلب شيل بياناته في أي وقت.",
    topic: "privacy",
  },
  {
    id: "privacy",
    q: "بياناتي وقوايمي في أمان؟",
    a: "بنتعامل مع بياناتك حسب قانون حماية البيانات الشخصية 151 لسنة 2020، ومش بنبيع بياناتك الشخصية لأي حد. وكل التفاصيل في سياسة الخصوصية.",
    topic: "privacy",
  },
  {
    id: "intent",
    q: "جوميكسو بيعمل إيه، وإنت بتعمل إيه؟",
    a: "جوميكسو بيلاقيلك عملاء محتملين مناسبين لنوع النشاط والمنطقة اللي اخترتها، ببيانات التواصل المتاحة، ومع كل عميل اقتراح تبدأ بيه الكلام. الاقتراح بيوضح إيه معلومة ملحوظة وإيه استنتاج. وإنت اللي بتكلمهم وبتبعتلهم بنفسك وبطريقتك، وقرار الشراء بيبقى للعميل بعد كلامكم.",
    aData: "جوميكسو بيلاقيلك عملاء محتملين مناسبين لنوع النشاط والمنطقة اللي اخترتها، ببيانات التواصل المتاحة. وإنت اللي بتكلمهم وبتبعتلهم بنفسك وبطريقتك، وقرار الشراء بيبقى للعميل بعد كلامكم.",
    also: ["preview"],
    topic: "data",
  },
  {
    id: "contacts",
    q: "كل عميل بيوصل ببيانات إيه؟",
    a: `${POLICY.dataVaries} وتقدر تشترط «لازم تليفون» عشان تدفع بس على عملاء تقدر تكلمهم.`,
    also: ["pricing", "preview"],
    topic: "data",
  },
  {
    id: "sending",
    q: "هل جوميكسو بيبعت الرسايل تلقائي؟",
    a: `لا. ${POLICY.noBulkSend} تقدر تنسخ الرسالة وتعدّلها، وتعلّم كل عميل «اتواصلت» أو «مهتم» عشان تتابع.`,
    topic: "data",
  },
  {
    id: "topup",
    q: "إزاي بدفع؟",
    a: "بتختار عدد العملاء، فيظهرلك المبلغ ورقم فودافون كاش. بتحوّل وترفع صورة التحويل، وبنراجعه يدويًا في مواعيد العمل، وبعد الموافقة رصيدك بيتضاف وحملتك تبدأ.",
    also: ["pricing", "payment"],
    topic: "payment",
  },
  {
    id: "failure",
    q: "لو العملاء اللي لقيناهم أقل من رصيدك؟",
    a: `مش بيتخصم من رصيدك غير العملاء اللي وصلوك فعلًا، واللي فاضل بيرجع لرصيدك تستخدمه في أي حملة، أو تسترد تمنه خلال أول ${REFUND_TERMS.unusedRefundDays} يوم. ${POLICY.aiFailure}`,
    aData: `مش بيتخصم من رصيدك غير العملاء اللي وصلوك فعلًا، واللي فاضل بيرجع لرصيدك تستخدمه في أي حملة، أو تسترد تمنه خلال أول ${REFUND_TERMS.unusedRefundDays} يوم.`,
    also: ["pricing"],
    topic: "refund",
  },
  {
    id: "expiry",
    q: "الرصيد ليه مدة؟ وفيه اشتراك؟",
    a: "رصيدك مالوش تاريخ انتهاء، والباقة بتدفعها مرة واحدة من غير اشتراك ولا تجديد تلقائي.",
    also: ["pricing"],
    topic: "payment",
  },
  {
    id: "sources",
    q: "البيانات جاية منين؟ وحديثة؟",
    a: `${POLICY.sources} ممكن رقم يكون اتغيّر أو نشاط يكون قفل، وصيغة الرقم الصحيحة مش معناها إنه شغال. ولو باقتك فيها الاستبدال، الرقم اللي مش شغال بنعوّضه.`,
    topic: "data",
  },
  {
    id: "try",
    q: "أقدر أجرب قبل ما أدفع؟",
    a: "أيوه. قبل التسجيل بتجهّز خطة الاستهداف ببلاش. وبعد التسجيل عندك معاينة مجانية بنتايج حقيقية محدودة وبيانات تواصل مخفية جزئيًا.",
    aNoTrial: `أيوه. قبل التسجيل بتجهّز خطة الاستهداف ببلاش وتشوف هتستهدف مين وفين، وبعدها تقرّر تختار باقة ولا لأ. ولو دفعت، تمن الرصيد اللي ما استخدمتوش بيرجعلك لو طلبته في أول ${REFUND_TERMS.unusedRefundDays} يوم.`,
    also: ["pricing", "preview"],
    topic: "refund",
  },
]
