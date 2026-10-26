import { requireAuth } from "@/lib/auth-utils";
import { RequestForm } from "@/components/request/request-form";
import { AuthSessionProvider } from "@/components/providers/session-provider";
import {
  Sparkles,
  Shield,
  Clock,
  Users,
  CheckCircle,
  Star,
  Zap,
} from "lucide-react";
import { Header } from "@/components/landing/header";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";

export default async function RequestPage() {
  const user = await requireAuth();

  return (
    <AuthSessionProvider>
      <div className="min-h-screen bg-gradient-to-br from-[#0D1164]/5 via-white to-[#F78D60]/10">
        <DashboardHeader user={user} />
        <div className="mx-auto">
          <div className="grid lg:grid-cols-2 items-start">
            {/* Left Side - Trust Building Content */}
            <div className="w-full space-y-8 py-8 px-4 bg-gradient-to-b from-[#0D1164] to-[#640D5F]">
              <div className="text-center lg:text-right space-y-4">
                <h1 className="text-4xl font-bold text-white">
                  اطلب عملاء محققين
                </h1>
                <p className="text-lg text-white">
                  املأ النموذج أدناه وسيتواصل معك فريقنا لتوضيح التفاصيل وتحديد
                  السعر
                </p>
              </div>

              {/* Trust Indicators */}
              <div className="space-y-6">
                {/* Process Steps */}
                <div className="rounded-xl bg-white/10 border border-[#F78D60] p-6">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-white" />
                    كيف تعمل الخدمة؟
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg">
                        <span className="text-white font-bold">1</span>
                      </div>
                      <div>
                        <p className="font-medium text-white">تعبئة النموذج</p>
                        <p className="text-sm text-white">
                          املأ بيانات طلبك بدقة
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 rounded-lg">
                        <span className="text-white font-bold">2</span>
                      </div>
                      <div>
                        <p className="font-medium text-white">تواصل الفريق</p>
                        <p className="text-sm text-white">
                          نتواصل معك خلال 24 ساعة
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg">
                        <span className="text-white font-bold">3</span>
                      </div>
                      <div>
                        <p className="font-medium text-white">عينة مجانية</p>
                        <p className="text-sm text-white">
                          نرسل لك عينة قبل الدفع
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 rounded-lg">
                        <span className="text-white font-bold">4</span>
                      </div>
                      <div>
                        <p className="font-medium text-white">تسليم الملف</p>
                        <p className="text-sm text-white">
                          استلام الملف الكامل بعد الدفع
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Benefits */}
                <div className="bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-xl border border-[#0D1164]/10 p-6">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Shield className="h-5 w-5 text-white" />
                    لماذا تختار جوميكسو؟
                  </h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-white" />
                      <span className="text-white">
                        ليدز حقيقية وموثوقة 100%
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="h-5 w-5 text-white" />
                      <span className="text-white">
                        تنفيذ سريع خلال 24 ساعة
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Users className="h-5 w-5 text-white" />
                      <span className="text-white">فريق محترف ومتخصص</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Zap className="h-5 w-5 text-white" />
                      <span className="text-white">ضمان الجودة والموثوقية</span>
                    </div>
                  </div>
                </div>

                {/* Testimonials */}
                <div className="rounded-xl bg-white/10 border border-[#F78D60] p-6">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Star className="h-5 w-5 text-[#F78D60]" />
                    ماذا يقول عملاؤنا؟
                  </h3>
                  <div className="space-y-4">
                    <div className="bg-gradient-to-r from-[#EA2264]/20 to-[#F78D60]/20 p-4 rounded-lg">
                      <div className="flex items-center gap-2 text-[#F78D60] mb-2">
                        {"★".repeat(5)}
                      </div>
                      <p className="text-sm text-white">
                        "حصلت على 20 عميل محقق في أول أسبوع! الخدمة ممتازة
                        والليدز حقيقية بنسبة 100%"
                      </p>
                      <p className="text-xs text-white font-medium mt-2">
                        - أحمد السعدي
                      </p>
                    </div>
                    <div className="bg-gradient-to-r from-[#EA2264]/20 to-[#F78D60]/20 p-4 rounded-lg">
                      <div className="flex items-center gap-2 text-[#F78D60] mb-2">
                        {"★".repeat(5)}
                      </div>
                      <p className="text-sm text-white">
                        "الفريق محترف جداً والعينة المجانية أقنعتني بالخدمة.
                        أنصح الجميع بالتجربة"
                      </p>
                      <p className="text-xs text-white font-medium mt-2">
                        - سارة محمد
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side - Request Form */}
            <div className="w-full bg-white p-8 flex flex-col">
              <RequestForm userId={user.id} />
            </div>
          </div>
        </div>
      </div>
    </AuthSessionProvider>
  );
}

// Authenticated page: never prerender at build time.
export const dynamic = "force-dynamic"
