import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Star } from "lucide-react";

export function PricingList() {
  const [billingType, setBillingType] = useState("onetime");

  // const oneTimePackages = [
  //   {
  //     name: "Lite Pack",
  //     nameAr: "باقة البداية",
  //     price: 2000,
  //     perLeadCost: 20,
  //     description: "للتجربة الأولى",
  //     features: [
  //       "100 عميل محتمل عالي الجودة",
  //       "بيانات محدثة ودقيقة",
  //       "دعم فني أساسي",
  //       "تسليم خلال 24 ساعة",
  //     ],
  //     buttonText: "جرّب الآن",
  //     buttonColor: "bg-gradient-to-r from-[#640D5F] to-[#EA2264]",
  //   },
  //   {
  //     name: "Pro Pack",
  //     nameAr: "باقة النمو",
  //     price: 5000,
  //     perLeadCost: 16.7,
  //     description: "الأكثر طلباً للشركات الصغيرة",
  //     features: [
  //       "300 عميل محتمل مؤهل",
  //       "تصفية متقدمة حسب المعايير",
  //       "دعم فني متقدم",
  //       "تسليم خلال 12 ساعة",
  //       "تقرير تفصيلي مجاني",
  //     ],
  //     buttonText: "اطلب الآن",
  //     buttonColor: "bg-gradient-to-r from-[#EA2264] to-[#F78D60]",
  //     popular: false,
  //   },
  //   {
  //     name: "Business Pack",
  //     nameAr: "باقة التوسع",
  //     price: 7900,
  //     perLeadCost: 15.8,
  //     description: "للشركات الكبيرة والمشاريع الضخمة",
  //     features: [
  //       "500 عميل محتمل مستهدف",
  //       "تحليل متقدم للسوق",
  //       "دعم أولوية 24/7",
  //       "تسليم فوري",
  //       "استشارة تسويقية مجانية",
  //       "ضمان جودة 100%",
  //     ],
  //     buttonText: "ابدأ فوراً",
  //     buttonColor: "bg-gradient-to-r from-[#0D1164] to-[#640D5F]",
  //   },
  // ];

  // const monthlyPlans = [
  //   {
  //     name: "Starter Plan",
  //     nameAr: "خطة البداية",
  //     price: 2500,
  //     perLeadCost: 12.5,
  //     description: "مثالية للشركات الناشئة",
  //     features: [
  //       "200 عميل محتمل شهرياً",
  //       "تحديث مستمر للبيانات",
  //       "دعم فني متخصص",
  //       "تقارير شهرية",
  //       "إمكانية الإلغاء في أي وقت",
  //     ],
  //     buttonText: "اشترك الآن",
  //     buttonColor: "bg-gradient-to-r from-[#640D5F] to-[#EA2264]",
  //     savings: "وفر 38% مقارنة بالشراء لمرة واحدة",
  //   },
  //   {
  //     name: "Growth Plan",
  //     nameAr: "خطة النمو",
  //     price: 5000,
  //     perLeadCost: 10,
  //     description: "الأكثر شعبية للشركات المتنامية",
  //     features: [
  //       "500 عميل محتمل شهرياً",
  //       "تحليل تنافسي متقدم",
  //       "دعم أولوية",
  //       "تقارير أسبوعية مفصلة",
  //       "استشارة استراتيجية شهرية",
  //       "أدوات CRM متقدمة",
  //     ],
  //     buttonText: "اشترك وابدأ فوراً",
  //     buttonColor: "bg-gradient-to-r from-[#EA2264] to-[#F78D60]",
  //     popular: true,
  //     savings: "وفر 40% مقارنة بالشراء لمرة واحدة",
  //   },
  //   {
  //     name: "Scale Plan",
  //     nameAr: "خطة التوسع",
  //     price: 9900,
  //     perLeadCost: 8.25,
  //     description: "للشركات الكبيرة والمؤسسات",
  //     features: [
  //       "1200 عميل محتمل شهرياً",
  //       "ذكاء اصطناعي للتنبؤ",
  //       "مدير حساب مخصص",
  //       "تقارير يومية في الوقت الفعلي",
  //       "تكامل مع أنظمة CRM",
  //       "تدريب فريق العمل",
  //       "SLA مضمون 99.9%",
  //     ],
  //     buttonText: "تواصل معنا",
  //     buttonColor: "bg-gradient-to-r from-[#0D1164] to-[#640D5F]",
  //     savings: "وفر 48% مقارنة بالشراء لمرة واحدة",
  //   },
  // ];

const oneTimePackages = [
  {
    name: "Test Pack",
    nameAr: "باقة التجربة",
    price: 490,
    perLeadCost: 4.9,
    description: "للتجربة السريعة قبل أي قرار",
    features: [
      "100 شركة محتملة",
      "بيانات أساسية (اسم – رقم – نشاط)",
      "استهداف مجال واحد فقط",
      "تسليم خلال 48 ساعة",
    ],
    buttonText: "جرّب الخدمة",
  },
  {
    name: "Smart Pack",
    nameAr: "الباقة الذكية",
    price: 1190,
    perLeadCost: 3.96,
    description: "أفضل اختيار لمعظم الشركات",
    features: [
      "300 شركة محتملة",
      "استهداف حسب المجال + المحافظة",
      "استبعاد التكرار",
      "ترتيب البيانات حسب الأولوية",
      "تسليم خلال 24–48 ساعة",
    ],
    popular: true,
    badge: "الأكثر اختيارًا",
    buttonText: "اختيار ذكي",
  },
  {
    name: "Bulk Pack",
    nameAr: "باقة الكمية",
    price: 2190,
    perLeadCost: 4.38,
    description: "للي محتاج حجم بيانات كبير مرة واحدة",
    features: [
      "500 شركة محتملة",
      "استهداف مجال + محافظة",
      "استبعاد التكرار",
      "تسليم خلال 24–48 ساعة",
    ],
    buttonText: "احصل على الكمية",
  },
];


  return (
    <div className="w-full bg-[#640D5F]/5">
      <div
        className="w-full max-w-7xl mx-auto py-8 sm:py-12 lg:py-16"
        dir="rtl"
      >
        {/* Header */}
        <div className="max-w-3xl mx-auto text-center mb-8 sm:mb-10 lg:mb-14 px-2">
          <h2 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-[#0D1164] to-[#EA2264] bg-clip-text text-transparent leading-tight">
            خطط أسعار العملاء المحتملين
          </h2>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base lg:text-lg text-gray-600 max-w-2xl mx-auto">
            اختر الخطة التي تناسب احتياجاتك وميزانيتك - نضمن لك أفضل عائد على
            الاستثمار
          </p>
        </div>

        {/* Toggle */}
        {/* <div className="flex justify-center items-center gap-4 sm:gap-6 mb-8 sm:mb-10 lg:mb-12 relative">
          <label className="text-base sm:text-lg font-medium text-gray-800">
            دفعة واحدة
          </label>
          
          <label className="relative inline-block w-12 h-6 sm:w-14 sm:h-7 cursor-pointer order-1 sm:order-2">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={billingType === "monthly"}
              onChange={(e) =>
                setBillingType(e.target.checked ? "monthly" : "onetime")
              }
            />
            <span className="absolute inset-0 bg-gray-300 rounded-full transition-colors duration-200 ease-in-out peer-checked:bg-gradient-to-r peer-checked:from-[#EA2264] peer-checked:to-[#F78D60]"></span>
            <span className="absolute top-1/2 start-1 -translate-y-1/2 size-4 sm:size-5 bg-white rounded-full shadow-lg transition-transform duration-200 ease-in-out peer-checked:translate-x-[-20px] sm:peer-checked:translate-x-[-26px]"></span>
          </label>
          
          <label className="relative text-base sm:text-lg font-medium text-gray-800 order-3">
            اشتراك شهري
            <span className="absolute -top-12 sm:-top-14 right-16 sm:right-20 sm:-end-20">
              <span className="flex items-center">
                <svg
                  className="arrow w-8 h-5 sm:w-10 sm:h-6 absolute top-6 sm:top-8 right-[-25px] sm:right-[-35px] text-[#EA2264] rotate-190"
                  width="25"
                  height="15"
                  viewBox="0 0 45 25"
                  fill="none"
                  style={{ transform: "scaleY(-1)" }}
                >
                  <path
                    d="M43.2951 3.47877C43.8357 3.59191 44.3656 3.24541 44.4788 2.70484C44.5919 2.16427 44.2454 1.63433 43.7049 1.52119L43.2951 3.47877ZM4.63031 24.4936C4.90293 24.9739 5.51329 25.1423 5.99361 24.8697L13.8208 20.4272C14.3011 20.1546 14.4695 19.5443 14.1969 19.0639C13.9242 18.5836 13.3139 18.4152 12.8336 18.6879L5.87608 22.6367L1.92723 15.6792C1.65462 15.1989 1.04426 15.0305 0.563943 15.3031C0.0836291 15.5757 -0.0847477 16.1861 0.187863 16.6664L4.63031 24.4936ZM43.7049 1.52119C32.7389 -0.77401 23.9595 0.99522 17.3905 5.28788C10.8356 9.57127 6.58742 16.2977 4.53601 23.7341L6.46399 24.2659C8.41258 17.2023 12.4144 10.9287 18.4845 6.96211C24.5405 3.00476 32.7611 1.27399 43.2951 3.47877L43.7049 1.52119Z"
                    fill="currentColor"
                  />
                </svg>
                <span className="relative z-10 mt-2 sm:mt-4 inline-block whitespace-nowrap text-xs leading-5 font-bold uppercase bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white rounded-full py-1.5 px-3">
                  وفر حتى 50%
                </span>
              </span>
            </span>
          </label>
        </div> */}

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8 items-stretch px-4 sm:px-0">
          {/* {(billingType === "monthly" ? monthlyPlans : oneTimePackages).map( */}
          {oneTimePackages.map(
            (plan, index) => (
              <div
                key={plan.name}
                className={`flex flex-col h-full ${
                  plan.popular ? "lg:-mt-2 lg:mb-2 xl:-mt-4 xl:mb-4" : ""
                }`}
              >
                <Card
                  className={`relative h-full flex flex-col overflow-hidden transition-all duration-300 hover:shadow-xl bg-white ${
                    plan.popular
                      ? "border-2 border-[#EA2264] shadow-lg"
                      : "border border-gray-200 hover:border-[#EA2264]/30"
                  }`}
                >
                  {plan.popular && (
                    <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white text-center py-2 px-4 font-bold">
                      <div className="flex items-center justify-center gap-1 text-xs sm:text-sm">
                        <Star className="w-3 h-3 sm:w-4 sm:h-4 fill-current" />
                        الأكثر شعبية
                        <Star className="w-3 h-3 sm:w-4 sm:h-4 fill-current" />
                      </div>
                    </div>
                  )}

                  <CardHeader
                    className={`text-center ${
                      plan.popular ? "pt-12 sm:pt-14" : "pt-6 sm:pt-8"
                    } pb-4 sm:pb-6`}
                  >
                    <div className="mb-3 sm:mb-4">
                      <h4 className="font-bold text-lg sm:text-xl lg:text-2xl text-gray-800 mb-1 sm:mb-2">
                        {plan.nameAr}
                      </h4>
                      <p className="text-xs sm:text-sm text-gray-600">
                        {plan.description}
                      </p>
                    </div>

                    <div className="mb-2">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="font-bold text-3xl sm:text-4xl lg:text-5xl bg-gradient-to-r from-[#0D1164] to-[#EA2264] bg-clip-text text-transparent">
                          {plan.price.toLocaleString()}
                        </span>
                        <div className="text-right flex flex-col items-start">
                          <div className="text-sm sm:text-base text-gray-600">جنيه</div>
                          {billingType === "monthly" && (
                            <p className="text-xs text-gray-500">/ شهرياً</p>
                          )}
                        </div>
                      </div>
                      
                      {/* {plan.savings && (
                        <p className="text-xs sm:text-sm text-green-600 font-medium mt-1">
                          {plan.savings}
                        </p>
                      )} */}
                    </div>
                  </CardHeader>

                  <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col flex-grow">
                    <div className="mb-4 sm:mb-6 flex-grow">
                      <ul className="space-y-2 sm:space-y-3">
                        {plan.features.map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-2 sm:gap-3">
                            <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-green-500 shrink-0 mt-0.5" />
                            <span className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                              {feature}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Button
                      className={`w-full mt-4 sm:mt-6 ${"buttonColor" in plan ? plan.buttonColor : ""} hover:opacity-90 text-white font-bold py-2 sm:py-3 px-4 sm:px-6 rounded-lg sm:rounded-xl transition-all duration-300 transform hover:scale-105 text-sm sm:text-base`}
                    >
                      {plan.buttonText}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}