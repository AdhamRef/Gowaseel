"use client"

import { useState, useMemo } from "react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Eye, Search, X, Filter } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { ar } from "date-fns/locale"
import useSWR from "swr"
import axios from "axios"

const statusLabels: Record<string, string> = {
  PENDING: "في الانتظار",
  IN_DISCUSSION: "قيد المناقشة",
  SAMPLE_SENT: "تم إرسال العينة",
  AWAITING_PAYMENT: "في انتظار الدفع",
  PAID: "تم الدفع",
  DELIVERED: "تم التسليم",
  CLOSED: "مغلق",
}

const statusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  IN_DISCUSSION: "bg-blue-100 text-blue-800 border-blue-200",
  SAMPLE_SENT: "bg-purple-100 text-purple-800 border-purple-200",
  AWAITING_PAYMENT: "bg-orange-100 text-orange-800 border-orange-200",
  PAID: "bg-green-100 text-green-800 border-green-200",
  DELIVERED: "bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 text-[#0D1164] border-[#0D1164]/20",
  CLOSED: "bg-gray-100 text-gray-800 border-gray-200",
}

const fetcher = (url: string) => axios.get(url).then((res) => res.data)

export function AdminTicketsList() {
  const { data: tickets = [] } = useSWR("/api/tickets", fetcher)

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket: any) => {
      const matchesSearch =
        search === "" ||
        ticket.title?.toLowerCase().includes(search.toLowerCase()) ||
        ticket.client?.name?.toLowerCase().includes(search.toLowerCase())

      const matchesStatus = status === "all" || ticket.status === status
      return matchesSearch && matchesStatus
    })
  }, [tickets, search, status])

  const clearFilters = () => {
    setSearch("")
    setStatus("all")
  }

  return (
    <div className="space-y-4 px-4">
      {/* <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold bg-gradient-to-r from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
          إدارة الطلبات
        </h2>
      </div> */}

      {/* فلترة */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-lg border border-[#0D1164]/10">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#640D5F]" />
          <Input
            placeholder="بحث..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-10 border-[#0D1164]/20"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="border-[#0D1164]/20 min-w-[160px]">
            <SelectValue placeholder="الحالة" />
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
        {(search || status !== "all") && (
          <Button
            variant="ghost"
            onClick={clearFilters}
            className="text-[#640D5F] hover:bg-[#640D5F]/5"
          >
            <X className="ml-2 h-4 w-4" />
            مسح
          </Button>
        )}
      </div>

      {/* جدول */}
      <div className="overflow-x-auto border border-[#0D1164]/10 rounded-lg">
        <table className="min-w-full text-sm text-right">
          <thead className="bg-[#0D1164]/10 text-[#0D1164] font-semibold">
            <tr>
              <th className="px-4 py-2">العنوان</th>
              <th className="px-4 py-2">العميل</th>
              <th className="px-4 py-2">الحالة</th>
              <th className="px-4 py-2">المشغل</th>
              <th className="px-4 py-2">السعر</th>
              <th className="px-4 py-2">التاريخ</th>
              <th className="px-4 py-2">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filteredTickets.map((ticket: any) => (
              <tr
                key={ticket.id}
                className="border-b border-[#0D1164]/10 hover:bg-[#0D1164]/5"
              >
                <td className="px-4 py-2 font-medium">{ticket.title}</td>
                <td className="px-4 py-2">{ticket.client?.name}</td>
                <td className="px-4 py-2">
                  <Badge className={statusColors[ticket.status]}>
                    {statusLabels[ticket.status]}
                  </Badge>
                </td>
                <td className="px-4 py-2">
                  {ticket.assignedTo ? ticket.assignedTo.name : "—"}
                </td>
                <td className="px-4 py-2">
                  {ticket.priceQuoted ? (
                    <span className="font-bold text-[#640D5F]">{ticket.priceQuoted} ج.م</span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-2">
                  {format(new Date(ticket.createdAt), "dd/MM/yyyy", { locale: ar })}
                </td>
                <td className="px-4 py-2">
                  <Link href={`/admin/tickets/${ticket.id}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-[#0D1164]/20 text-[#0D1164] hover:bg-[#0D1164] hover:text-white"
                    >
                      <Eye className="ml-2 h-4 w-4" />
                      عرض
                    </Button>
                  </Link>
                </td>
              </tr>
            ))}
            {filteredTickets.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-6 text-[#640D5F]">
                  لا توجد نتائج مطابقة
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
