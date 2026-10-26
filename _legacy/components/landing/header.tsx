"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Menu, X, Sparkles } from "lucide-react"
import { useState } from "react"
import { motion } from "framer-motion"

export function Header() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <header className="relative top-0 z-40 w-full border-b bg-white/80 dark:bg-black/40 backdrop-blur-md shadow-sm">
      <div className="container mx-auto flex h-16 sm:h-20 items-center justify-between px-4 xs:px-6 sm:px-8">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex-shrink-0"
        >
          <Link href="/" className="flex gap-1 sm:gap-2 items-center justify-center">
            <Image 
              className="h-8 w-8 sm:h-10 sm:w-10 lg:h-12 lg:w-12" 
              src="https://i.ibb.co/Nnx6MWH6/GWLogo.png" 
              alt="Logo" 
              width={48} 
              height={48} 
            />
            <span className="font-bold text-xl sm:text-2xl lg:text-3xl bg-gradient-to-tr from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
              جوميكسو
            </span>
          </Link>
        </motion.div>

        {/* Desktop Menu */}
        <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
                    <Link
            href="/#PricingList"
            className="text-sm xl:text-base font-medium hover:text-[#EA2264] transition-colors duration-300 hover:scale-105"
          >
            الأسعار
          </Link>
          <Link
            href="/#TrustKnowHow"
            className="text-sm xl:text-base font-medium hover:text-[#EA2264] transition-colors duration-300 hover:scale-105"
          >
            ما يميزنا
          </Link>
          {/* <Link
            href="/#Testimonials"
            className="text-sm xl:text-base font-medium hover:text-[#EA2264] transition-colors duration-300 hover:scale-105"
          >
            آراء عملائنا
          </Link> */}
          <Link
            href="/#FAQ"
            className="text-sm xl:text-base font-medium hover:text-[#EA2264] transition-colors duration-300 hover:scale-105"
          >
            أسئلة شائعة
          </Link>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden sm:flex items-center gap-3 lg:gap-4">
          <Link href="/auth/signin">
            <Button
              size="sm"
              className="text-sm lg:text-base bg-gradient-to-r from-[#640D5F] to-[#EA2264] hover:from-[#EA2264] hover:to-[#F78D60] text-white shadow-lg hover:shadow-xl hover:cursor-pointer duration-300 rounded-lg transition-colors px-4 lg:px-6 py-4 lg:py-5"
            >
              أحصل علي عملائك
            </Button>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="sm"
          className="sm:hidden p-2"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="sr-only">{isMobileMenuOpen ? "Close menu" : "Open menu"}</span>
        </Button>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3 }}
          className="sm:hidden border-t bg-white/95 dark:bg-black/70 backdrop-blur-lg absolute w-full left-0 top-full"
        >
          <div className="container px-4 xs:px-6 py-6 space-y-4">
            <nav className="space-y-4">
              <Link 
                href="/#PricingList" 
                className="block text-base font-medium hover:text-[#EA2264] py-2 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                الأسعار
              </Link>
              <Link 
                href="/#TrustKnowHow" 
                className="block text-base font-medium hover:text-[#EA2264] py-2 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                ما يميزنا
              </Link>
              {/* <Link 
                href="/#Testimonials" 
                className="block text-base font-medium hover:text-[#EA2264] py-2 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                آراء عملائنا
              </Link> */}
              <Link 
                href="/#FAQ" 
                className="block text-base font-medium hover:text-[#EA2264] py-2 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                أسئلة شائعة
              </Link>
            </nav>
            <div className="flex flex-col gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Link href="/auth/signin" onClick={() => setIsMobileMenuOpen(false)}>
                <Button className="w-full bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white py-3 text-base">
                  أحصل علي عملائك
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>
      )}
    </header>
  )
}