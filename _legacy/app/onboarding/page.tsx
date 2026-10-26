// app/onboarding/page.tsx
import { requireAuth } from "@/lib/auth-utils";
import { AuthSessionProvider } from "@/components/providers/session-provider";
import {
  Sparkles,
  Shield,
  Clock,
  Users,
  CheckCircle,
  Star,
  Zap,
  Circle,
  Target,
  TrendingUp,
  ArrowLeft,
} from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { Header } from "@/components/landing/header";
import { HeaderOnboarding } from "@/components/landing/headerOnboarding";
import Image from "next/image";

export default async function OnboardingPage() {
  const user = await requireAuth();

  return (
    <AuthSessionProvider>
      
      <div className="min-h-screen bg-gradient-to-br from-[#0D1164]/5 via-white to-[#F78D60]/10" dir="rtl">
        {/* <HeaderOnboarding /> */}
        <div className="mx-auto">
          <div className="grid lg:grid-cols-2 items-start">
            {/* Left Side - Visual Engagement */}
            <div className="w-full h-full space-y-8 py-8 px-6 bg-gradient-to-b from-[#0D1164] to-[#640D5F] relative overflow-hidden">
              {/* Decorative elements */}
              <div className="absolute top-10 right-10 opacity-10">
                <Circle size={120} strokeWidth={0.5} fill="#F78D60" />
              </div>
              <div className="absolute bottom-20 left-16 opacity-10">
                <Target size={80} strokeWidth={0.5} fill="#FFFFFF" />
              </div>
              <div className="absolute top-20 left-20 opacity-10">
                <TrendingUp size={100} strokeWidth={0.5} fill="#FFFFFF" />
              </div>
              
              <div className="text-center space-y-4 relative z-10">
                <div className="flex justify-center">
                    <Image className="h-14 w-14" src="https://i.ibb.co/MypWM55j/GWLogo-White.png" alt="Logo" width={56} height={56} />
                </div>
                <h1 className="text-4xl font-bold text-white">
                  ابدأ رحلتك مع جوميكسو
                </h1>
                <p className="text-lg text-white/90">
                  خطوات بسيطة ونوصلك لعملاء جدد
                </p>
              </div>


              {/* Trust Badges */}
              <div className="grid grid-cols-2 gap-4 relative z-10">
                <div className="bg-white/10 rounded-lg p-3 text-center border border-white/20">
                  <Users className="h-6 w-6 text-white mx-auto mb-1" />
                  <p className="text-white text-sm">+500 عميل</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center border border-white/20">
                  <CheckCircle className="h-6 w-6 text-white mx-auto mb-1" />
                  <p className="text-white text-sm">ضمان الجودة</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center border border-white/20">
                  <Clock className="h-6 w-6 text-white mx-auto mb-1" />
                  <p className="text-white text-sm">24 ساعة</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3 text-center border border-white/20">
                  <Zap className="h-6 w-6 text-white mx-auto mb-1" />
                  <p className="text-white text-sm">نتائج سريعة</p>
                </div>
              </div>

              {/* Trust Indicators Section */}
              <div className="bg-white/10 rounded-xl p-6 border border-white/20 relative z-10">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2 justify-center">
                  <Shield className="h-5 w-5 text-white" />
                  <span>لماذا تملأ هذه المعلومات؟</span>
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-300 flex-shrink-0" />
                    <span className="text-white text-sm">تخصيص الخدمة حسب احتياجاتك</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-300 flex-shrink-0" />
                    <span className="text-white text-sm">توفير وقتك وجهدك</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-300 flex-shrink-0" />
                    <span className="text-white text-sm">نتائج أفضل وتحقيق أهدافك</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side - Onboarding Form */}
            <div className="w-full bg-white flex flex-col">
              <OnboardingForm userId={user.id} userName={user.name || ""} />
            </div>
          </div>
        </div>
      </div>
    </AuthSessionProvider>
  );
}
// Authenticated page: never prerender at build time.
export const dynamic = "force-dynamic"
