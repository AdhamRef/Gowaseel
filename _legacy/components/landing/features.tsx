import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Shield, Clock, Users, CheckCircle, Phone, Database, Sparkles, Award, Zap } from "lucide-react"

const features = [
  {
    icon: Shield,
    title: "ضمان الجودة",
    description: "جميع البيانات محققة ومؤكدة مع ضمان استرداد المال إذا لم تكن راضياً عن الجودة",
    color: "text-green-600",
    bgColor: "bg-green-50",
    borderColor: "border-green-200",
  },
  {
    icon: Clock,
    title: "تسليم سريع",
    description: "احصل على عينة مجانية خلال ساعات وقاعدة البيانات الكاملة خلال 24 ساعة",
    color: "text-secondary",
    bgColor: "bg-secondary/10",
    borderColor: "border-secondary/20",
  },
  {
    icon: Users,
    title: "عملاء مؤهلين",
    description: "جميع العملاء مؤهلين ومهتمين بالخدمات المماثلة لما تقدمه شركتك",
    color: "text-primary",
    bgColor: "bg-primary/10",
    borderColor: "border-primary/20",
  },
  {
    icon: CheckCircle,
    title: "عينة مجانية",
    description: "احصل على عينة من 5 عملاء مجاناً لتتأكد من جودة البيانات قبل الشراء",
    color: "text-blue-600",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
  },
  {
    icon: Phone,
    title: "أرقام شغالة",
    description: "جميع أرقام الهواتف محدثة وشغالة مع ضمان أن أقل من 10% غير شغالة",
    color: "text-purple-600",
    bgColor: "bg-purple-50",
    borderColor: "border-purple-200",
  },
  {
    icon: Database,
    title: "بيانات شاملة",
    description: "اسم الشركة، جهة الاتصال، الهاتف، البريد، المنصب، العنوان، والمزيد",
    color: "text-indigo-600",
    bgColor: "bg-indigo-50",
    borderColor: "border-indigo-200",
  },
]

export function Features() {
  return (
    <section id="features" className="py-24 px-4 bg-gradient-to-b from-background to-muted/30">
      <div className="container max-w-7xl mx-auto">
        <div className="text-center space-y-6 mb-20">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Sparkles className="h-8 w-8 text-secondary" />
            <Award className="h-8 w-8 text-primary" />
            <Zap className="h-8 w-8 text-accent" />
          </div>
          <h2 className="text-4xl lg:text-5xl font-bold text-balance">
            لماذا تختار{" "}
            <span className="text-transparent bg-gradient-to-l from-primary to-secondary bg-clip-text">منصتنا؟</span>
          </h2>
          <p className="text-xl lg:text-2xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            نوفر لك أفضل خدمة للحصول على عملاء محققين ومؤهلين لشركتك مع ضمان الجودة والسرعة
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <Card
              key={index}
              className={`${feature.borderColor} hover:shadow-xl transition-all duration-300 hover:-translate-y-2 group overflow-hidden relative`}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-transparent to-muted/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

              <CardHeader className="relative z-10">
                <div
                  className={`h-16 w-16 rounded-xl ${feature.bgColor} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}
                >
                  <feature.icon className={`h-8 w-8 ${feature.color}`} />
                </div>
                <CardTitle className="text-2xl font-bold group-hover:text-primary transition-colors duration-300">
                  {feature.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-muted-foreground leading-relaxed text-lg">{feature.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-20 text-center">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
            <div className="space-y-2">
              <div className="text-3xl font-bold text-primary">99.9%</div>
              <div className="text-sm text-muted-foreground">معدل الرضا</div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-secondary">24/7</div>
              <div className="text-sm text-muted-foreground">دعم فني</div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-accent">1000+</div>
              <div className="text-sm text-muted-foreground">مشروع مكتمل</div>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-green-600">ISO</div>
              <div className="text-sm text-muted-foreground">معتمد دولياً</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
