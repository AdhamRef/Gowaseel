"use client";
import { Brain, Filter, HandCoins, Search } from "lucide-react";
import React from "react";

export function TrustKnowHow() {
  return (
    <div className="flex flex-col gap-8 sm:gap-10 lg:gap-12 max-w-[85rem] px-4 xs:px-6 sm:px-8 lg:px-12 py-8 sm:py-12 lg:py-16 mx-auto">
      {/* First Section - Image & Content */}
      <div>
        <div className="flex flex-col lg:grid lg:grid-cols-2 lg:items-center lg:gap-8 xl:gap-12 2xl:gap-16">
          {/* Image - Order changes for better mobile flow */}
          <div className="order-2 lg:order-1 mt-6 sm:mt-8 lg:mt-0">
            <img
              className="rounded-xl w-full h-full max-w-md mx-auto lg:max-w-full lg:mx-0"
              src="https://ddi-dev.com/uploads/create-crm.png"
              alt="Features Image"
              loading="lazy"
            />
          </div>

          {/* Content */}
          <div className="order-1 lg:order-2 mt-0 sm:mt-4 lg:mt-0">
            <div className="space-y-4 sm:space-y-6 lg:space-y-8">
              <div className="space-y-3 sm:space-y-4">
                <h2 className="font-bold text-2xl xs:text-3xl sm:text-4xl lg:text-4xl xl:text-5xl text-gray-800 dark:text-neutral-200 leading-tight text-center lg:text-right">
                  لية تختار <span className="text-[#0D1164]">جوميكسو</span> ؟
                </h2>
                <p className="text-gray-500 dark:text-neutral-400 text-base sm:text-lg lg:text-xl leading-relaxed text-center lg:text-right max-w-2xl mx-auto lg:mx-0">
                  في <span className="font-bold text-[#0D1164]">جوميكسو</span>{" "}
                  مش مجرد بنسلمك أرقام عملاء… إحنا أول شركة في مصر متخصصة في{" "}
                  <span className="font-bold">
                    توليد ليدز جديدة، مخصصة ومؤكدة بالذكاء الاصطناعي
                  </span>
                  . ساعدنا مئات الشركات تكبر مبيعاتها وتوصل لعملاء حقيقيين
                  جاهزين للشراء. و اللي بيميزنا:
                </p>
              </div>

              {/* Feature Points */}
              <ul className="space-y-3 sm:space-y-4">
                {/* Fresh & Customized Leads */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">ليدز جديدة 100%:</span> ليدز
                      جديدة ومخصصة لمجالك، منطقتك والجمهور المستهدف
                    </span>
                  </div>
                </li>

                {/* High Qualified Leads */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">جودة AI:</span> فلترة دقيقة بـ
                      AI Tools حصرية + فريق مختص
                    </span>
                  </div>
                </li>

                {/* Trust & Transparency */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">عينة مجانية:</span> عينة
                      مجانية قبل الدفع علشان تتأكد بنفسك من جودة الليدز
                    </span>
                  </div>
                </li>

                {/* Time Saving */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">توفير وقت:</span> ركّز على
                      البيع وسيب التسويق علينا
                    </span>
                  </div>
                </li>

                {/* Scalable */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">قابل للتوسع:</span> خطط تبدأ
                      صغير وتكبر مع نمو احتياجاتك
                    </span>
                  </div>
                </li>

                {/* Easy Access */}
                <li className="flex gap-x-3 sm:gap-x-4">
                  <span className="mt-0.5 size-5 sm:size-6 flex justify-center items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-pink-800/30 dark:text-blue-400 flex-shrink-0">
                    ✔
                  </span>
                  <div className="grow">
                    <span className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-neutral-400">
                      <span className="font-bold">سهولة الوصول:</span> تسجيل ←
                      طلب ← استلام الليدز بخطوات بسيطة
                    </span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Second Section - Process Steps */}
      <div className="mt-4 sm:mt-6 lg:mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-start gap-6 sm:gap-8 lg:gap-10 xl:gap-12">
          {/* Step 1 */}
          <div className="text-center sm:text-right">
            <div className="flex justify-center sm:justify-end">
              <Search className="shrink-0 size-8 sm:size-9 lg:size-10 text-[#EA2264]" />
            </div>
            <div className="bg-gradient-to-r from-[#EA2264]/30 to-[#F78D60]/30 h-0.5 mt-4 sm:mt-6">
              <div className="bg-[#EA2264] w-8 sm:w-9 h-0.5 mx-auto sm:mx-0"></div>
            </div>
            <div className="mt-4 sm:mt-5">
              <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-800 dark:text-neutral-200">
                1. جمع البيانات الذكي
              </h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-neutral-400 leading-relaxed">
                نستخدم تقنيات Scraping متقدمة لاستخراج بيانات العملاء من مصادر
                متعددة زي Google Maps و منصات متخصصة بدقة وسرعة.
              </p>
            </div>
          </div>

          {/* Step 2 */}
          <div className="text-center sm:text-right">
            <div className="flex justify-center sm:justify-end">
              <Brain className="shrink-0 size-8 sm:size-9 lg:size-10 text-[#EA2264]" />
            </div>
            <div className="bg-gradient-to-r from-[#EA2264]/30 to-[#F78D60]/30 h-0.5 mt-4 sm:mt-6">
              <div className="bg-[#EA2264] w-8 sm:w-9 h-0.5 mx-auto sm:mx-0"></div>
            </div>
            <div className="mt-4 sm:mt-5">
              <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-800 dark:text-neutral-200">
                2. تقييم الجودة بالذكاء الاصطناعي
              </h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-neutral-400 leading-relaxed">
                خوارزميات AI بتتنبأ بدرجة جودة الليدز، وتفلتر الداتا بناءً على
                نشاط الشركة، حجمها، واحتمالية تحويلها لعميل حقيقي.
              </p>
            </div>
          </div>

          {/* Step 3 */}
          <div className="text-center sm:text-right">
            <div className="flex justify-center sm:justify-end">
              <Filter className="shrink-0 size-8 sm:size-9 lg:size-10 text-[#EA2264]" />
            </div>
            <div className="bg-gradient-to-r from-[#EA2264]/30 to-[#F78D60]/30 h-0.5 mt-4 sm:mt-6">
              <div className="bg-[#EA2264] w-8 sm:w-9 h-0.5 mx-auto sm:mx-0"></div>
            </div>
            <div className="mt-4 sm:mt-5">
              <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-800 dark:text-neutral-200">
                3. فلترة وتحقق يدوي
              </h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-neutral-400 leading-relaxed">
                بعد الفلترة الآلية، فريقنا بيراجع ويدقق الليدز يدويًا للتأكد من
                صلاحيتها وحداثتها قبل ما توصل ليك.
              </p>
            </div>
          </div>

          {/* Step 4 */}
          <div className="text-center sm:text-right">
            <div className="flex justify-center sm:justify-end">
              <HandCoins className="shrink-0 size-8 sm:size-9 lg:size-10 text-[#EA2264]" />
            </div>
            <div className="bg-gradient-to-r from-[#EA2264]/30 to-[#F78D60]/30 h-0.5 mt-4 sm:mt-6">
              <div className="bg-[#EA2264] w-8 sm:w-9 h-0.5 mx-auto sm:mx-0"></div>
            </div>
            <div className="mt-4 sm:mt-5">
              <h3 className="text-base sm:text-lg lg:text-xl font-bold text-gray-800 dark:text-neutral-200">
                4. تسليم Leads جاهزة للتحويل
              </h3>
              <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-neutral-400 leading-relaxed">
                في الآخر بتستلم Leads عالية الجودة، فريش، ومتطابقة مع احتياجاتك.
                يعني تركز على إغلاق الصفقات و سيب التسويق علينا.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
