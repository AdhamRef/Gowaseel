import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Star, Gift } from "lucide-react";
import { PricingList } from "./pricingList";

export function Pricing() {


  return (
    <>
    <PricingList />
    <div
      className="w-full max-w-7xl mx-auto pb-10 lg:pb-14"
      dir="rtl"
    >

      {/* Free Sample Banner */}
      <div className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white p-6 rounded-2xl text-center mb-8 mt-16">
        <div className="flex items-center justify-center gap-2 mb-3">
          <Gift className="w-6 h-6" />
          <h3 className="text-xl font-bold">عينة مجانية!</h3>
        </div>
        <p className="text-lg mb-4">
          احصل على 10 عملاء محتملين مجاناً لتجربة جودة خدماتنا
        </p>
        <Button className="bg-white text-[#EA2264] hover:bg-gray-100 font-bold px-6 py-2">
          احصل على العينة المجانية
        </Button>
      </div>

      {/* Comparison Section */}
      <div className="mt-8 bg-gradient-to-br from-gray-50 to-white p-8 rounded-2xl border">
        <h3 className="text-2xl font-bold text-center mb-8 bg-gradient-to-r from-[#0D1164] to-[#EA2264] bg-clip-text text-transparent">
          مقارنة الأسعار - لماذا الاشتراك الشهري أوفر؟
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-center">
            <thead>
              <tr className="border-b-2 border-[#EA2264]">
                <th className="py-3 px-4 font-bold text-gray-800">
                  نوع الباقة
                </th>
                <th className="py-3 px-4 font-bold text-gray-800">
                  عدد العملاء
                </th>
                <th className="py-3 px-4 font-bold text-gray-800">
                  السعر الإجمالي
                </th>
                <th className="py-3 px-4 font-bold text-gray-800">
                  تكلفة العميل الواحد
                </th>
                <th className="py-3 px-4 font-bold text-gray-800">الوفورات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr className="hover:bg-red-50">
                <td className="py-4 px-4 font-medium">
                  Lite Pack (دفعة واحدة)
                </td>
                <td className="py-4 px-4">100</td>
                <td className="py-4 px-4">2,000 جنيه</td>
                <td className="py-4 px-4 text-red-600 font-bold">20 جنيه</td>
                <td className="py-4 px-4 text-red-600">-</td>
              </tr>
              <tr className="hover:bg-green-50">
                <td className="py-4 px-4 font-medium">Starter Plan (شهري)</td>
                <td className="py-4 px-4">200</td>
                <td className="py-4 px-4">2,500 جنيه</td>
                <td className="py-4 px-4 text-green-600 font-bold">
                  12.5 جنيه
                </td>
                <td className="py-4 px-4 text-green-600 font-bold">وفر 38%</td>
              </tr>
              <tr className="hover:bg-green-50 bg-green-50">
                <td className="py-4 px-4 font-medium">Growth Plan (شهري)</td>
                <td className="py-4 px-4">500</td>
                <td className="py-4 px-4">5,000 جنيه</td>
                <td className="py-4 px-4 text-green-600 font-bold">10 جنيه</td>
                <td className="py-4 px-4 text-green-600 font-bold">وفر 50%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Upsell Message */}
      <div className="mt-10 bg-gradient-to-r from-[#0D1164] to-[#640D5F] text-white p-6 rounded-2xl text-center">
        <h3 className="text-xl font-bold mb-3">💡 نصيحة ذكية للتوفير</h3>
        <p className="mb-4">
          العملاء الذين يشترون باقات الدفعة الواحدة يمكنهم التحويل للاشتراك
          الشهري والحصول على خصم فوري 40%!
        </p>
        <Button className="bg-[#EA2264] hover:bg-[#F78D60] text-white font-bold px-6 py-2 rounded-xl transition-all duration-300">
          اشترك في خطة Growth الآن بخصم 40%
        </Button>
      </div>
    </div>
    </>
  );
}