"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Menu, X, Sparkles } from "lucide-react"
import { useState } from "react"
import { motion } from "framer-motion"

export function HeaderOnboarding() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/80 dark:bg-black/40 backdrop-blur-md shadow-sm">
      <div className="container mx-auto flex h-14 items-center justify-between">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Link href="/" className="flex gap-2 items-center justify-center">
            <Image className="h-10 w-10" src="https://i.ibb.co/Nnx6MWH6/GWLogo.png" alt="Logo" width={48} height={48} />
            <span className="font-bold text-xl bg-gradient-to-tr from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
              جو واصل
            </span>
          </Link>
        </motion.div>
      </div>
    </header>
  )
}
