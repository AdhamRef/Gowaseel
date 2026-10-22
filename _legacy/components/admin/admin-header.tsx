"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { signOut } from "next-auth/react"
import { User, LogOut, Settings, BarChart3, Sparkles } from "lucide-react"
import type { User as UserType } from "next-auth"

interface AdminHeaderProps {
  user: UserType
}

export function AdminHeader({ user }: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="container max-w-7xl mx-auto flex h-16 items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-r from-[#0D1164] to-[#640D5F] flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-xl bg-gradient-to-r from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
              لوحة الإدارة
            </span>
          </Link>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          <Link href="/admin" className="text-sm font-medium text-[#0D1164] hover:text-[#EA2264] transition-colors">
            الطلبات
          </Link>
          <Link href="/admin/analytics" className="text-sm font-medium text-[#0D1164] hover:text-[#EA2264] transition-colors">
            التحليلات
          </Link>
          <Link href="/admin/users" className="text-sm font-medium text-[#0D1164] hover:text-[#EA2264] transition-colors">
            المستخدمين
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8 border border-[#0D1164]/20">
                  <AvatarFallback className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white">
                    {user.name?.charAt(0) || "إ"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <div className="flex items-center justify-start gap-2 p-2 border-b border-[#0D1164]/10">
                <div className="flex flex-col space-y-1 leading-none">
                  <p className="font-medium text-[#0D1164]">{user.name}</p>
                  <p className="w-[200px] truncate text-sm text-[#640D5F]">{user.email}</p>
                  <p className="text-xs bg-gradient-to-r from-[#EA2264] to-[#F78D60] bg-clip-text text-transparent font-bold">
                    {user.role === "ADMIN" ? "مدير" : "مشغل"}
                  </p>
                </div>
              </div>
              <DropdownMenuItem className="text-[#0D1164] hover:bg-[#0D1164]/5">
                <User className="ml-2 h-4 w-4" />
                <span>الملف الشخصي</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="text-[#0D1164] hover:bg-[#0D1164]/5">
                <Settings className="ml-2 h-4 w-4" />
                <span>الإعدادات</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="text-[#0D1164] hover:bg-[#0D1164]/5">
                <BarChart3 className="ml-2 h-4 w-4" />
                <span>التقارير</span>
              </DropdownMenuItem>
              <DropdownMenuItem 
                className="text-[#EA2264] hover:bg-[#EA2264]/5"
                onClick={() => signOut({ callbackUrl: "/", redirect: true, })}
              >
                <LogOut className="ml-2 h-4 w-4" />
                <span>تسجيل الخروج</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}