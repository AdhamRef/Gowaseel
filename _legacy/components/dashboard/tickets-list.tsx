"use client";
import React, { useState, useMemo } from "react";
import {
  FileText,
  Building,
  MapPin,
  Target,
  Users,
  Calendar,
  Search,
  X,
  Rocket,
  Eye,
  Download,
} from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import Link from "next/link";
import { Button } from "../ui/button";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";

const statusLabels = {
  PENDING: "في الانتظار",
  IN_DISCUSSION: "قيد المناقشة",
  SAMPLE_SENT: "تم إرسال العينة",
  AWAITING_PAYMENT: "في انتظار الدفع",
  PAID: "تم الدفع",
  DELIVERED: "تم التسليم",
  CLOSED: "مغلق",
};

const statusColors = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-300",
  IN_DISCUSSION: "bg-blue-100 text-blue-800 border-blue-300",
  SAMPLE_SENT: "bg-purple-100 text-purple-800 border-purple-300",
  AWAITING_PAYMENT: "bg-orange-100 text-orange-800 border-orange-300",
  PAID: "bg-green-100 text-green-800 border-green-300",
  DELIVERED:
    "bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 text-[#0D1164] border-[#0D1164]/30",
  CLOSED: "bg-gray-100 text-gray-800 border-gray-300",
};

const industryIcons = {
  عقارات: Building,
  تعليم: Users,
  طب: Building, // Using Building as fallback
  تجارة: Target,
  تقنية: Building,
};

export default function TicketsList({ tickets }: { tickets: any }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [industryFilter, setIndustryFilter] = useState("all");

  const industryStats = tickets.reduce((acc: any, ticket: any) => {
    acc[ticket.industry] = (acc[ticket.industry] || 0) + 1;
    return acc;
  }, {});

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket: any) => {
      const matchesSearch =
        search === "" ||
        ticket.title.toLowerCase().includes(search.toLowerCase()) ||
        ticket.details.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || ticket.status === statusFilter;
      const matchesIndustry =
        industryFilter === "all" || ticket.industry === industryFilter;

      return matchesSearch && matchesStatus && matchesIndustry;
    });
  }, [tickets, search, statusFilter, industryFilter]);

  return (
    <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm sm:shadow-md border border-gray-100 overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-6 border-b border-gray-100">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
          <h2 className="text-lg sm:text-xl font-bold text-[#0D1164] flex items-center gap-2">
            <FileText className="h-5 w-5 sm:h-6 sm:w-6" />
            جميع الطلبات ({filteredTickets.length})
          </h2>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
            {/* Search */}
            <div className="relative flex-1 sm:flex-none sm:w-48">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-3 w-3 sm:h-4 sm:w-4 text-gray-400" />
              <input
                type="text"
                placeholder="ابحث في الطلبات..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-3 pr-8 py-2 border border-gray-200 rounded-lg text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0D1164]/20 focus:border-[#0D1164]/30"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute left-2 top-1/2 transform -translate-y-1/2"
                >
                  <X className="h-3 w-3 sm:h-4 sm:w-4 text-gray-400" />
                </button>
              )}
            </div>

            {/* Status Filter */}
            <Select onValueChange={setStatusFilter} value={statusFilter}>
              <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm w-full sm:w-32 sm:w-36">
                <SelectValue placeholder="جميع الحالات" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع الحالات</SelectItem>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Industry Filter */}
            <Select onValueChange={setIndustryFilter} value={industryFilter}>
              <SelectTrigger className="h-9 sm:h-10 text-xs sm:text-sm w-full sm:w-32 sm:w-36">
                <SelectValue placeholder="جميع المجالات" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">جميع المجالات</SelectItem>
                {Object.keys(industryStats).map((industry) => (
                  <SelectItem key={industry} value={industry}>
                    {industry}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Active Filters Info */}
        {(search || statusFilter !== "all" || industryFilter !== "all") && (
          <div className="mb-3 p-2 sm:p-3 bg-gradient-to-r from-[#EA2264]/5 to-[#F78D60]/5 rounded-lg border border-[#EA2264]/10">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="text-[#0D1164] font-medium">
                عدد النتائج: {filteredTickets.length}
              </span>
              <button
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setIndustryFilter("all");
                }}
                className="text-[#EA2264] hover:text-[#640D5F] font-medium"
              >
                مسح الفلاتر
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tickets List */}
      <div className="divide-y divide-gray-100">
        {filteredTickets.map((ticket: any) => {
          const IconComponent =
            industryIcons[ticket.industry as keyof typeof industryIcons] ||
            Building;
          return (
            <div
              key={ticket.id}
              className="p-3 sm:p-6 hover:bg-gray-50 transition-colors group border-b border-gray-100"
            >
              <div className="flex flex-col gap-3">
                {/* Header Section */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="p-1.5 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg flex-shrink-0">
                        <IconComponent className="h-3 w-3 sm:h-4 sm:w-4 text-white" />
                      </div>
                      <h3 className="text-sm sm:text-lg font-bold text-[#0D1164] group-hover:text-[#640D5F] transition-colors line-clamp-2 flex-1 min-w-0">
                        {ticket.title}
                      </h3>
                    </div>
                    {/* PENDING Status Tip */}
                    <div className="flex gap-2 items-center">
                      {ticket.status === "PENDING" && (
                        <div className="bg-blue-50 border border-blue-200 rounded-full px-3 py-2 flex items-center gap-2">
                          <div className="bg-blue-100 rounded-full p-1">
                            <svg
                              className="h-3 w-3 text-blue-600"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </div>
                          <span className="text-xs text-blue-700 font-medium">
                            سيتم التواصل معك خلال 24 ساعة
                          </span>
                        </div>
                      )}
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium border ${
                          statusColors[
                            ticket.status as keyof typeof statusColors
                          ]
                        } flex-shrink-0 mt-1`}
                      >
                        {
                          statusLabels[
                            ticket.status as keyof typeof statusLabels
                          ]
                        }
                      </span>
                    </div>
                  </div>

                  {/* Quick Info Row */}
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      <span>
                        منذ{" "}
                        {formatDistanceToNow(new Date(ticket.createdAt), {
                          addSuffix: false,
                          locale: ar,
                        })}
                      </span>
                    </div>

                    {ticket.priceQuoted && (
                      <div className="text-right">
                        <div className="text-lg font-bold bg-gradient-to-r from-[#EA2264] to-[#F78D60] bg-clip-text text-transparent">
                          {ticket.priceQuoted.toLocaleString()} جنيه
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Grid - Stacked on mobile */}
                <div className="flex flex-col sm:flex-row gap-2 text-xs sm:text-sm">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Building className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                      <span className="truncate">{ticket.industry}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                      <span className="truncate">{ticket.country}</span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Target className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                      <span className="truncate">
                        {(ticket.cities || []).join(", ")}
                      </span>
                    </div>
                    {ticket.quantity && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Users className="h-3 w-3 sm:h-4 sm:w-4 flex-shrink-0" />
                        <span>{ticket.quantity?.toLocaleString()} ليد</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Description */}
                {ticket.details && (
                  <p className="text-gray-600 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                    {ticket.details}
                  </p>
                )}

                {/* Actions - Stacked on mobile */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <button className="flex-1 cursor-pointer bg-white border border-[#0D1164]/20 text-[#0D1164] hover:bg-[#0D1164] hover:text-white px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 flex items-center justify-center gap-2">
                    <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                    عرض التفاصيل
                  </button>

                  {ticket.sampleFileUrl && (
                    <button className="flex-1 bg-white border border-[#640D5F]/20 text-[#640D5F] hover:bg-[#640D5F] hover:text-white px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 flex items-center justify-center gap-2">
                      <Download className="h-3 w-3 sm:h-4 sm:w-4" />
                      تحميل العينة
                    </button>
                  )}

                  {ticket.finalFileUrl && ticket.status === "DELIVERED" && (
                    <button className="flex-1 bg-gradient-to-r from-[#EA2264] to-[#F78D60] hover:from-[#640D5F] hover:to-[#EA2264] text-white px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 flex items-center justify-center gap-2">
                      <Download className="h-3 w-3 sm:h-4 sm:w-4" />
                      تحميل الملف النهائي
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty States */}
      {tickets.length === 0 && (
        <div className="text-center py-4 sm:py-8 flex flex-col items-center gap-3 sm:gap-4 px-4">
          <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 flex items-center justify-center mx-auto">
            <Users className="h-6 w-6 sm:h-8 sm:w-8 text-[#0D1164]" />
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[#0D1164]">
            جاهز تجيب عملاء جدد؟
          </h3>
          <p className="text-gray-600 text-sm sm:text-base max-w-md">
            ابدأ أول طلب دلوقتي واحصل على عينة مجانية من العملاء المهتمين بمجالك
            🚀
          </p>
          <Link href="/request" className="mt-2">
            <Button
              className="px-4 py-2 sm:px-6 sm:py-3 text-sm sm:text-base
                bg-gradient-to-r from-[#640D5F] to-[#EA2264] 
                hover:from-[#EA2264] hover:to-[#F78D60]
                text-white shadow-lg hover:shadow-xl transition-colors duration-300 rounded-sm flex gap-2 items-center"
            >
              <Rocket className="w-4 h-4 sm:w-5 sm:h-5" />
              ابدأ الآن
            </Button>
          </Link>
        </div>
      )}

      {filteredTickets.length === 0 && tickets.length > 0 && (
        <div className="text-center py-8 sm:py-16 px-4">
          <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 flex items-center justify-center mx-auto mb-3 sm:mb-4">
            <Search className="h-6 w-6 sm:h-8 sm:w-8 text-[#0D1164]" />
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[#0D1164] mb-1 sm:mb-2">
            لا توجد نتائج مطابقة
          </h3>
          <p className="text-gray-600 text-sm sm:text-base">
            جرب تعديل معايير البحث أو إزالة الفلاتر
          </p>
        </div>
      )}
    </div>
  );
}
