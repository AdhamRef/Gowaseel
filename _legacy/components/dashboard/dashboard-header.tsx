"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "next-auth/react";
import { User, LogOut, Plus } from "lucide-react";
import type { User as UserType } from "next-auth";
import Image from "next/image";

interface DashboardHeaderProps {
  user: UserType;
}

export function DashboardHeader({ user }: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
      <div className="px-3 sm:px-4 lg:px-6 mx-auto max-w-7xl flex h-14 sm:h-16 items-center justify-between">
        {/* Logo and Brand */}
        <div className="flex items-center gap-4 sm:gap-6">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Image
              className="h-8 w-8 sm:h-10 sm:w-10"
              src="https://i.ibb.co/Nnx6MWH6/GWLogo.png"
              alt="Logo"
              width={40}
              height={40}
            />
            <span className="font-bold text-lg sm:text-xl bg-gradient-to-r from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
              لوحة التحكم
            </span>
          </Link>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/request" className="flex-shrink-0">
            <Button
              size="sm"
              className="px-3 py-1 sm:px-4 sm:py-2 text-xs sm:text-sm
                bg-gradient-to-r from-[#EA2264] to-[#F78D60] 
                hover:from-[#640D5F] hover:to-[#EA2264]
                text-white shadow-lg hover:shadow-xl transition-colors duration-300 rounded-sm flex gap-1 items-center"
            >
              <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
              <span className="block">طلب جديد</span>
            </Button>
          </Link>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-7 w-7 sm:h-8 sm:w-8 border border-[#0D1164]/20">
                  <AvatarFallback className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white text-xs sm:text-sm">
                    {user.name?.charAt(0) || "م"}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-48 sm:w-56"
              align="end"
              forceMount
            >
              <div className="flex items-center justify-start gap-2 p-2 border-b border-gray-100">
                <div className="flex flex-col space-y-1 leading-none">
                  <p className="font-medium text-[#0D1164] text-sm sm:text-base">
                    {user.name}
                  </p>
                  <p className="w-full max-w-[140px] sm:max-w-[180px] truncate text-xs sm:text-sm text-[#640D5F]">
                    {user.email}
                  </p>
                </div>
              </div>
              <DropdownMenuItem className="text-[#0D1164] hover:bg-[#0D1164]/5 text-xs sm:text-sm">
                <User className="ml-2 h-3 w-3 sm:h-4 sm:w-4" />
                <span>الملف الشخصي</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-[#EA2264] hover:bg-[#EA2264]/5 text-xs sm:text-sm"
                onClick={() => signOut({ callbackUrl: "/", redirect: true })}
              >
                <LogOut className="ml-2 h-3 w-3 sm:h-4 sm:w-4" />
                <span>تسجيل الخروج</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
