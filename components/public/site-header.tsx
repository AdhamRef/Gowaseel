"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ArrowLeft, Menu } from "lucide-react"
import { cn } from "@/components/public/cn"
import { Logo } from "@/components/brand/logo"
import { buttonVariants } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import { HOME } from "@/content/copy"

const NAV = HOME.nav.links
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/**
 * Public header — Direction B: 64px white bar, hairline + soft shadow once the page
 * scrolls, links in ink with a blue active state, the ONE action blue button
 * (48px desktop, 44px phones). Phones: the menu opens a sheet from the start
 * (right) side. Past the hero on the landing pages the phone CTA hides
 * (html[data-sticky-cta]) because the action bar carries it.
 */
export function SiteHeader() {
  const pathname = usePathname()
  // /for-individuals starts with an account, so the plan button would compete with it.
  const showCta = pathname !== "/for-individuals"
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  // Close the mobile menu on navigation.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const isActive = (href: string) => !href.startsWith("/#") && (pathname === href || pathname?.startsWith(`${href}/`))

  return (
    <header className={cn("sticky top-0 z-40 border-b bg-background transition-[border-color,box-shadow] duration-[var(--dur-2)]", scrolled ? "border-border shadow-xs" : "border-transparent")}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-1.5 focus:text-sm focus:text-background">
        {HOME.nav.skip}
      </a>
      <div className="container-page flex h-16 items-center gap-4">
        <div className="flex flex-1 items-center">
          <Logo size="sm" />
        </div>

        <nav aria-label="القائمة الرئيسية" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "inline-flex h-11 items-center rounded-md px-3 text-sm font-semibold text-foreground transition-colors duration-[var(--dur-1)] hover:text-primary",
                    isActive(item.href) && "text-primary",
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
          <Link href="/auth/signin" className={buttonVariants({ variant: "ghost", size: "lg" })}>
            {HOME.nav.signin}
          </Link>
          {showCta ? (
            <Link href={HOME.nav.ctaHref} data-cta="header" className={buttonVariants({ size: "lg" })}>
              {HOME.nav.cta}
            </Link>
          ) : null}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          {showCta ? (
            <Link href={HOME.nav.ctaHref} data-cta="header-mobile" className={cn(buttonVariants({ size: "default" }), "px-3.5 text-sm")}>
              {HOME.nav.cta}
            </Link>
          ) : null}
          <button
            type="button"
            className={cn("inline-flex size-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted", focusRing)}
            aria-expanded={open}
            aria-label={HOME.nav.openMenu}
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </button>
        </div>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="gap-0 bg-card p-0">
          <div className="flex h-16 items-center border-b px-4">
            <SheetTitle className="sr-only">{HOME.nav.menu}</SheetTitle>
            <SheetDescription className="sr-only">روابط الموقع والدخول</SheetDescription>
            <Logo size="sm" />
          </div>
          <nav aria-label="القائمة الرئيسية (موبايل)" className="flex-1 overflow-y-auto px-2 py-3">
            <ul className="flex flex-col">
              {[...NAV, { href: "/contact", label: HOME.nav.contact }].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn("flex min-h-12 items-center rounded-lg px-3 font-medium text-foreground hover:bg-muted", isActive(item.href) && "bg-accent text-accent-foreground", focusRing)}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="grid gap-2 border-t p-4">
            <Link href={HOME.nav.ctaHref} data-cta="menu" onClick={() => setOpen(false)} className={buttonVariants({ size: "xl", block: true })}>
              {HOME.nav.cta}
              <ArrowLeft className="size-5" aria-hidden />
            </Link>
            <Link href="/auth/signin" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline", size: "xl", block: true })}>
              {HOME.nav.signin}
            </Link>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
