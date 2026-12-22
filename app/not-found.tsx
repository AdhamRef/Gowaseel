import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { buttonVariants } from "@/components/ui/button"

export const metadata: Metadata = { title: "الصفحة مش موجودة", robots: { index: false } }

/** Every unknown address (public site, dashboard and admin). Replaces the English framework default. */
export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col bg-canvas">
      <header className="border-b bg-background">
        <div className="container-page flex h-16 items-center">
          <Logo size="sm" />
        </div>
      </header>
      <main className="container-page flex flex-1 flex-col items-center justify-center py-16 text-center">
        <p className="num text-price font-bold text-primary">404</p>
        <h1 className="mt-4 font-display text-h1 font-bold text-foreground">الصفحة دي مش موجودة</h1>
        <p className="mt-3 max-w-[28rem] text-body text-muted-foreground">ممكن الرابط قديم أو مكتوب غلط. ارجع للرئيسية، ولو محتاج مساعدة كلّمنا.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonVariants({ size: "lg" })}>
            الصفحة الرئيسية <ArrowLeft aria-hidden />
          </Link>
          <Link href="/contact" className={buttonVariants({ variant: "outline", size: "lg" })}>
            تواصل معانا
          </Link>
        </div>
      </main>
    </div>
  )
}
