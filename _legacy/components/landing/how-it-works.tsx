import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FileText, MessageSquare, Download, CreditCard } from "lucide-react"

const steps = [
  {
    icon: FileText,
    number: "1",
    title: "اطلب العملاء",
    description: "املأ النموذج بتفاصيل العملاء المطلوبين: التخصص، المدينة، والمتطلبات الإضافية",
  },
  {
    icon: MessageSquare,
    number: "2",
    title: "التواصل والتسعير",
    description: "سيتواصل معك فريقنا لتوضيح التفاصيل وتحديد السعر المناسب لطلبك",
  },
  {
    icon: Download,
    number: "3",
    title: "عينة مجانية",
    description: "احصل على عينة من 5 عملاء مجاناً لتتأكد من جودة البيانات قبل الدفع",
  },
  {
    icon: CreditCard,
    number: "4",
    title: "الدفع والتسليم",
    description: "ادفع عبر التحويل البنكي أو فودافون كاش واحصل على قاعدة البيانات الكاملة",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 px-4 bg-muted/20">
      <div className="container max-w-6xl mx-auto">
        <div className="text-center space-y-4 mb-16">
          <h2 className="text-3xl lg:text-4xl font-bold">كيف يعمل النظام؟</h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            عملية بسيطة وسريعة للحصول على العملاء المحققين لشركتك في 4 خطوات فقط
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {steps.map((step, index) => (
            <Card key={index} className="relative overflow-hidden border-primary/10">
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="h-12 w-12 rounded-lg bg-primary flex items-center justify-center">
                      <step.icon className="h-6 w-6 text-primary-foreground" />
                    </div>
                    <Badge variant="secondary" className="text-lg font-bold">
                      {step.number}
                    </Badge>
                  </div>
                  <h3 className="text-xl font-semibold">{step.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{step.description}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
