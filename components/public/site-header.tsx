"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { Menu } from "lucide-react"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/brand/logo"
import { buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { HOME } from "@/content/copy"

const NAV = HOME.nav.links

const CTA = "inline-flex items-center justify-center rounded-lg bg-cta font-bold text-white transition-colors hover:bg-cta-hover"

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus/40"

export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // Landing pages open on a dark hero: the header is dark until the hero has scrolled away.
  const darkPage = pathname === "/" || !!pathname?.startsWith("/for/")
  const [overHero, setOverHero] = useState(darkPage)

  // Close the mobile menu on navigation.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Hairline bottom border only once the page scrolls (Clay-style).
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 4)
      const sentinel = darkPage ? document.getElementById("hero-sentinel") : null
      // Dark bands further down (data-header-dark) keep the header navy, so it never turns a muddy grey over them.
      const overDark =
        darkPage &&
        Array.from(document.querySelectorAll<HTMLElement>("[data-header-dark]")).some((el) => {
          const r = el.getBoundingClientRect()
          return r.top <= 36 && r.bottom >= 36
        })
      setOverHero((!!sentinel && sentinel.getBoundingClientRect().top > 72) || overDark)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [darkPage])

  const dark = darkPage && overHero

  const isActive = (href: string) => !href.startsWith("/#") && (pathname === href || pathname?.startsWith(`${href}/`))

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow]",
        dark
          ? "border-white/10 bg-[#081333]"
          : cn(
              "bg-white/85 backdrop-blur-md backdrop-saturate-150 supports-[backdrop-filter]:bg-white/75",
              scrolled ? "border-border shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_8px_24px_-18px_rgba(16,24,39,0.25)]" : "border-transparent",
            ),
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:right-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-1.5 focus:text-sm focus:text-white">
        انتقل للمحتوى
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:h-[4.5rem] sm:px-6 lg:px-8">
        <div className="flex flex-1 items-center">
          <Logo size="sm" tone={dark ? "light" : "dark"} />
        </div>

        <nav aria-label="القائمة الرئيسية" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-2 text-[0.9375rem] font-semibold transition-colors",
                    dark ? "text-white/75 hover:text-white" : "text-mk-body hover:text-mk-plum",
                    isActive(item.href) && (dark ? "text-white" : "text-mk-plum"),
                    focusRing,
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden flex-1 items-center justify-end gap-1.5 md:flex">
          <Link href="/auth/signin" className={buttonVariants({ variant: "ghost", size: "lg", className: dark ? "text-white hover:bg-white/10 hover:text-white" : "text-foreground" })}>
            {HOME.nav.signin}
          </Link>
          <Link href={HOME.nav.ctaHref} data-cta="header" className={cn(CTA, "h-11 px-6 text-[0.9375rem]")}>
            {HOME.nav.cta}
          </Link>
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <Link href={HOME.nav.ctaHref} data-cta="header-mobile" className={cn(CTA, "h-9 px-3.5 text-sm")}>
            {HOME.nav.cta}
          </Link>
          <button
            type="button"
            className={cn("inline-flex h-9 w-9 items-center justify-center rounded-md", dark ? "text-white hover:bg-white/10" : "text-foreground hover:bg-black/5", focusRing)}
            aria-expanded={open}
            aria-label="افتح القائمة"
            onClick={() => setOpen(true)}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[85%] gap-0 bg-white p-0 sm:max-w-sm">
          <div className="flex h-16 items-center border-b border-border px-4 pr-12">
            <SheetTitle className="sr-only">القائمة</SheetTitle>
            <SheetDescription className="sr-only">روابط الموقع والدخول</SheetDescription>
            <Logo size="sm" />
          </div>
          <nav aria-label="القائمة الرئيسية (موبايل)" className="flex-1 overflow-y-auto px-2 py-3">
            <ul className="flex flex-col">
              {[...NAV, { href: "/contact", label: "تواصل معانا" }].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn("block rounded-md px-3 py-3 text-[0.9375rem] font-medium text-foreground hover:bg-muted", isActive(item.href) && "bg-muted", focusRing)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-2 border-t border-border p-4">
            <Link href={HOME.nav.ctaHref} data-cta="menu" onClick={() => setOpen(false)} className={cn(CTA, "h-12 w-full text-base")}>
              {HOME.nav.cta}
            </Link>
            <Link href="/auth/signin" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline", size: "xl", className: "w-full" })}>
              {HOME.nav.signin}
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
