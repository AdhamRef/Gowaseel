"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Users, Target, TrendingUp, Sparkles, Shield, Clock } from "lucide-react"

export function Hero() {
  return (
    <section className="relative py-24 px-4 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-background to-secondary/5" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(20,78,99,0.1),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(234,88,12,0.1),transparent_50%)]" />

      <div className="container max-w-7xl mx-auto relative">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-10">
            <div className="space-y-6">
              <Badge
                variant="secondary"
                className="text-base px-4 py-2 bg-primary text-primary-foreground border-primary/20"
              >
                <Sparkles className="ml-2 h-4 w-4" />
                منصة B2B موثوقة للعملاء المحققين
              </Badge>

              <h1 className="text-5xl lg:text-7xl font-bold leading-tight text-balance">
                عايز عملاء جاهزين؟
                <span className="text-transparent bg-gradient-to-l from-primary to-secondary bg-clip-text block mt-2">
                  اطلب ليدز مُحققين
                </span>
                <span className="text-foreground">للشركات والمؤسسات اليوم</span>
              </h1>

              <p className="text-xl lg:text-2xl text-muted-foreground leading-relaxed max-w-2xl">
                احصل على قاعدة بيانات عملاء مؤهلين ومحققين لشركتك مع ضمان الجودة والدقة. نوفر لك عينة مجانية قبل الشراء
                لضمان رضاك التام.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-6">
              <Link href="/request">
                <Button
                  size="lg"
                  className="text-xl px-10 py-8 bg-gradient-to-l from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  اطلب الآن
                  <ArrowLeft className="mr-3 h-6 w-6" />
                </Button>
              </Link>
              <Link href="#how-it-works">
                <Button
                  variant="outline"
                  size="lg"
                  className="text-xl px-10 py-8 border-2 border-primary/30 hover:border-primary hover:bg-primary/5 transition-all duration-300 bg-transparent"
                >
                  كيف يعمل؟
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-8 pt-6">
              <div className="flex items-center gap-3">
                <Shield className="h-6 w-6 text-green-600" />
                <span className="text-base font-medium">ضمان استرداد أو تبديل إذا كان {">"}10% أرقام غير شغالة</span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-6 w-6 text-secondary" />
                <span className="text-base font-medium">تسليم خلال 24 ساعة</span>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <Card className="p-8 bg-gradient-to-br from-card to-card/50 backdrop-blur border-2 border-primary/20 shadow-2xl">
              <CardContent className="p-0">
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse" />
                    <h3 className="text-xl font-bold text-primary">عينة مجانية من قاعدة البيانات</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-6 p-6 bg-gradient-to-br from-muted/30 to-muted/10 rounded-xl border border-primary/10">
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">اسم الشركة:</span>
                        <p className="font-medium">شركة التقنية المتقدمة</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">جهة الاتصال:</span>
                        <p className="font-medium">أحمد محمد</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">الهاتف:</span>
                        <p className="font-medium text-secondary">+20 100 123 4567</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">البريد:</span>
                        <p className="font-medium text-secondary">ahmed@tech.com</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">المنصب:</span>
                        <p className="font-medium">مدير المبيعات</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-semibold text-primary text-sm">المدينة:</span>
                        <p className="font-medium">القاهرة</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-3 gap-6">
              <Card className="p-6 text-center bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20 hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                <Users className="h-10 w-10 text-primary mx-auto mb-3" />
                <div className="text-3xl font-bold text-primary">500+</div>
                <div className="text-sm text-muted-foreground font-medium">عميل راضي</div>
              </Card>
              <Card className="p-6 text-center bg-gradient-to-br from-secondary/5 to-secondary/10 border-secondary/20 hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                <Target className="h-10 w-10 text-secondary mx-auto mb-3" />
                <div className="text-3xl font-bold text-secondary">95%</div>
                <div className="text-sm text-muted-foreground font-medium">دقة البيانات</div>
              </Card>
              <Card className="p-6 text-center bg-gradient-to-br from-accent/5 to-accent/10 border-accent/20 hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                <TrendingUp className="h-10 w-10 text-accent mx-auto mb-3" />
                <div className="text-3xl font-bold text-accent">24h</div>
                <div className="text-sm text-muted-foreground font-medium">وقت التسليم</div>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
