import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Phone } from "lucide-react"

export function CTA() {
  return (
    <section className="py-20 px-4 bg-primary text-primary-foreground">
      <div className="container max-w-4xl mx-auto text-center space-y-8">
        <h2 className="text-3xl lg:text-4xl font-bold">جاهز لتنمية شركتك؟</h2>
        <p className="text-xl opacity-90 max-w-2xl mx-auto">
          ابدأ الآن واحصل على عملاء محققين لشركتك مع عينة مجانية وضمان الجودة
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/request">
            <Button size="lg" variant="secondary" className="text-lg px-8 py-6">
              اطلب عملاءك الآن
              <ArrowLeft className="mr-2 h-5 w-5" />
            </Button>
          </Link>
          <Button
            size="lg"
            variant="outline"
            className="text-lg px-8 py-6 border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary bg-transparent"
          >
            <Phone className="ml-2 h-5 w-5" />
            اتصل بنا: +20 100 123 4567
          </Button>
        </div>
      </div>
    </section>
  )
}
