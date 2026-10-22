import React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle, MessageCircle, Shield, Zap } from "lucide-react";

type Props = Record<string, never>;

const FAQ = (props: Props) => {
  const faqData = [
    {
      id: "item-1",
      icon: <Zap className="w-5 h-5" />,
      question: "إزاي Gowasel هيساعدني أوصل لفرص أسرع؟",
      answer:
        "من خلال تقنيات الذكاء الاصطناعي بنجمع أحدث الفرص من منصات مختلفة في مكان واحد، ونرشحلك الأنسب حسب اهتماماتك ومهاراتك. كده بتوفّر وقتك ومجهودك وتزود فرصك إنك تلاقي المناسب بسرعة.",
    },
    {
      id: "item-2",
      icon: <Shield className="w-5 h-5" />,
      question: "هل الفرص الموجودة على Gowasel مضمونة وحديثة؟",
      answer:
        "نعم ✅ إحنا مش بنعتمد على قواعد بيانات قديمة. كل الفرص اللي بتشوفها بتتسحب بشكل لحظي من منصات مختلفة، وبيتم التحقق منها بشكل دوري عشان تضمن إنها حديثة وصحيحة.",
    },
    {
      id: "item-3",
      icon: <MessageCircle className="w-5 h-5" />,
      question: "هل أقدر أفلتر الفرص حسب اهتماماتي؟",
      answer:
        "بالطبع ✔️ تقدر تختار اهتماماتك (تصميم، برمجة، كتابة، تسويق، إلخ) والنظام هيعرضلك بس الفرص اللي تناسبك. وكمان تقدر تعمل بحث مخصص وتستلم تنبيهات لما يظهر جديد.",
    },
    {
      id: "item-4",
      icon: <HelpCircle className="w-5 h-5" />,
      question: "هل الخدمة مجانية ولا باشتراك؟",
      answer:
        "إحنا بنوفر نسخة مجانية تديك وصول محدود للفرص. لو عايز مميزات أكتر زي التنبيهات الذكية، التصفية المتقدمة، والأدوات المساعدة في التقديم، تقدر تشترك في الباقة المدفوعة بأسعار مناسبة.",
    },
    {
      id: "item-5",
      icon: <Shield className="w-5 h-5" />,
      question: "هل في دعم فني أو مساعدة أثناء استخدام المنصة؟",
      answer:
        "أيوة، عندنا فريق دعم جاهز يرد عليك في أقل من 30 دقيقة. سواء عبر الواتساب، الإيميل أو الشات المباشر في المنصة. هدفنا إنك تركز على استغلال الفرص وإحنا نسهّل عليك كل شيء.",
    },
    {
      id: "item-6",
      icon: <MessageCircle className="w-5 h-5" />,
      question: "إيه اللي يميز Gowasel عن أي موقع فرص تاني؟",
      answer:
        "إحنا مش مجرد موقع بيعرض وظائف أو مهام. Gowasel بيستخدم الذكاء الاصطناعي لترشيح الأفضل ليك، بيوفرلك وقتك، وبيساعدك في كتابة عرض قوي للعملاء أو الشركات. يعني فرص أكتر + نجاح أسرع.",
    },
  ];

  return (
    <div className="w-full py-16 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Grid Container */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Header Section */}
          <div className="lg:col-span-5 lg:sticky lg:top-8 space-y-6">
            <div className="space-y-4">
              <h2 className="text-3xl md:text-4xl xl:text-5xl font-bold text-zinc-800 leading-tight">
                أسئلة شائعة
              </h2>
              <p className="text-gray-600 text-lg max-w-2xl">
                بعض الأسئلة التي تتكرر من شركاء جو واصل وزوار الموقع. هل لديك أي
                سؤال؟
              </p>
            </div>

            {/* Buttons Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button className="bg-gradient-to-tr from-[#0D1164] to-[#640D5F] text-white px-6 py-3 rounded-full font-medium hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-300 text-center">
                تواصل معنا الآن
              </button>
              <button className="text-[#EA2264] px-6 py-3 rounded-full font-medium hover:bg-[#EA2264]/5 transition-all duration-300 border border-[#EA2264]/20 hover:border-[#EA2264]/40 text-center">
                اطلب استشارة مجانية
              </button>
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="lg:col-span-7">
            <Accordion type="single" collapsible className="w-full">
              <div className="grid">
                {faqData.map((faq) => (
                  <AccordionItem
                    key={faq.id}
                    value={faq.id}
                    className="border-b-2 border-gray-200 overflow-hidden transition-all duration-300"
                  >
                    <AccordionTrigger className="px-4 sm:px-6 py-4 sm:py-5 hover:no-underline hover:bg-gray-50/50 transition-all duration-300 group">
                      <div className="grid grid-cols-[auto_1fr] gap-3 sm:gap-4 items-center w-full text-right">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-r from-[#EA2264]/10 to-[#640D5F]/10 grid place-items-center group-hover:from-[#EA2264]/20 group-hover:to-[#F78D60]/20 transition-all duration-300">
                          <div className="text-[#640D5F]">{faq.icon}</div>
                        </div>
                        <span className="font-semibold text-zinc-800 text-base sm:text-lg leading-relaxed">
                          {faq.question}
                        </span>
                      </div>
                    </AccordionTrigger>

                    <AccordionContent className="px-4 sm:px-6 pb-4 sm:pb-6">
                      <div className="grid grid-cols-[auto_1fr] gap-3 sm:gap-4">
                        <div className="w-8 h-8 sm:w-10 sm:h-10"></div>
                        <p className="text-gray-600 leading-relaxed text-sm sm:text-base text-right">
                          {faq.answer}
                        </p>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </div>
            </Accordion>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FAQ;
