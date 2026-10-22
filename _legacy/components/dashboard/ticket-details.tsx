import {
  Download,
  ArrowRight,
  Clock,
  User,
  MapPin,
  Building,
  FileText,
  MessageSquare,
  CreditCard,
  Sparkles,
  Map,
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import type { Ticket, User as DbUser, Note, Payment } from "@prisma/client";

// Users are passed to the browser: password hashes must never be included.
type UserType = Omit<DbUser, "passwordHash">;

interface TicketDetailsProps {
  ticket: Ticket & {
    client: UserType;
    assignedTo: UserType | null;
    notes: (Note & { user: UserType })[];
    payments: Payment[];
  };
}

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
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  IN_DISCUSSION: "bg-blue-100 text-blue-800 border-blue-200",
  SAMPLE_SENT: "bg-purple-100 text-purple-800 border-purple-200",
  AWAITING_PAYMENT: "bg-orange-100 text-orange-800 border-orange-200",
  PAID: "bg-green-100 text-green-800 border-green-200",
  DELIVERED:
    "bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 text-[#0D1164] border-[#0D1164]/20",
  CLOSED: "bg-gray-100 text-gray-800 border-gray-200",
};

export function TicketDetails({ ticket }: TicketDetailsProps) {
  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 p-6 bg-white rounded-xl shadow-lg border border-[#0D1164]/10">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <button className="flex items-center gap-2 px-4 py-2 text-[#0D1164] hover:bg-[#0D1164]/5 rounded-lg transition-colors duration-300">
              <ArrowRight className="h-5 w-5" />
              <span className="font-medium">العودة للوحة التحكم</span>
            </button>
          </Link>
          <div className="h-8 w-1 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-full"></div>
          <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
            {ticket.title}
          </h1>
        </div>
        <span
          className={`px-4 py-2 rounded-full text-sm font-medium border ${
            statusColors[ticket.status as keyof typeof statusColors]
          }`}
        >
          {statusLabels[ticket.status as keyof typeof statusLabels]}
        </span>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main Content - 2/3 width */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ticket Details Card */}
          <div className="bg-white rounded-xl shadow-lg border border-[#0D1164]/10 overflow-hidden">
            <div className="bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 p-6 border-b border-[#0D1164]/10">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                  <FileText className="h-6 w-6 text-white" />
                </div>
                <h2 className="text-xl font-bold text-[#0D1164]">
                  تفاصيل الطلب
                </h2>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                  <Building className="h-5 w-5 text-[#0D1164]" />
                  <div>
                    <span className="text-sm font-medium text-[#640D5F]">
                      التخصص:
                    </span>
                    <p className="text-[#0D1164] font-medium">
                      {ticket.industry}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                  <Map className="h-5 w-5 text-[#0D1164]" />
                  <div>
                    <span className="text-sm font-medium text-[#640D5F]">
                      الدولة:
                    </span>
                    <p className="text-[#0D1164] font-medium">
                      {ticket.country}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                  <Clock className="h-5 w-5 text-[#0D1164]" />
                  <div>
                    <span className="text-sm font-medium text-[#640D5F]">
                      تاريخ الإنشاء:
                    </span>
                    <p className="text-[#0D1164] font-medium">
                      {formatDistanceToNow(new Date(ticket.createdAt), {
                        addSuffix: true,
                        locale: ar,
                      })}
                    </p>
                  </div>
                </div>
                {ticket.quantity && (
                  <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                    <User className="h-5 w-5 text-[#0D1164]" />
                    <div>
                      <span className="text-sm font-medium text-[#640D5F]">
                        الكمية:
                      </span>
                      <p className="text-[#0D1164] font-medium">
                        {ticket.quantity} عميل
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                  <MapPin className="h-5 w-5 text-[#0D1164]" />
                  <div>
                    <span className="text-sm font-medium text-[#640D5F]">
                      المناطق:
                    </span>
                    <p className="text-[#0D1164] font-medium">
                      {ticket.cities.join(", ")}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gradient-to-r from-[#F78D60]/5 to-[#EA2264]/5 rounded-lg border border-[#F78D60]/20">
                <h4 className="font-bold text-[#0D1164] mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#EA2264]" />
                  تفاصيل الطلب:
                </h4>
                <p className="text-[#640D5F] leading-relaxed">
                  {ticket.details}
                </p>
              </div>
            </div>
          </div>

          {/* Notes Section */}
          {ticket.notes.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg border border-[#0D1164]/10 overflow-hidden">
              <div className="bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 p-6 border-b border-[#0D1164]/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-[#EA2264] to-[#F78D60] rounded-lg">
                    <MessageSquare className="h-6 w-6 text-white" />
                  </div>
                  <h2 className="text-xl font-bold text-[#0D1164]">
                    الملاحظات والتحديثات
                  </h2>
                </div>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {ticket.notes.map((note) => (
                    <div
                      key={note.id}
                      className="p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border-r-4 border-[#0D1164]"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#0D1164] to-[#640D5F] flex items-center justify-center text-white text-sm font-medium">
                            {note.user.name?.charAt(0) || "U"}
                          </div>
                          <span className="font-medium text-[#0D1164]">
                            {note.user.name}
                          </span>
                        </div>
                        <span className="text-xs text-[#640D5F]">
                          {formatDistanceToNow(new Date(note.createdAt), {
                            addSuffix: true,
                            locale: ar,
                          })}
                        </span>
                      </div>
                      <p className="text-[#640D5F] text-sm leading-relaxed">
                        {note.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar - 1/3 width */}
        <div className="space-y-6">
          {/* Price Card */}
          {ticket.priceQuoted && (
            <div className="bg-white rounded-xl shadow-lg border border-[#0D1164]/10 overflow-hidden">
              <div className="bg-gradient-to-r from-[#0D1164] to-[#640D5F] p-6 text-white">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  السعر المقترح
                </h2>
              </div>
              <div className="p-6 text-center">
                <div className="text-3xl lg:text-4xl font-bold bg-gradient-to-r from-[#EA2264] to-[#F78D60] bg-clip-text text-transparent">
                  {ticket.priceQuoted} جنيه
                </div>
                <p className="text-[#640D5F] mt-2 text-sm">
                  السعر شامل جميع الخدمات والضمان
                </p>
                <div className="mt-4 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                  <p className="text-xs text-[#640D5F]">
                    يشمل {ticket.quantity || 1} عميل محقق
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Files Card */}
          <div className="bg-white rounded-xl shadow-lg border border-[#0D1164]/10 overflow-hidden">
            <div className="bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 p-6 border-b border-[#0D1164]/10">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-[#EA2264] to-[#F78D60] rounded-lg">
                  <Download className="h-6 w-6 text-white" />
                </div>
                <h2 className="text-xl font-bold text-[#0D1164]">
                  الملفات والتحميلات
                </h2>
              </div>
            </div>
            <div className="p-6 space-y-4">
              {ticket.sampleFileUrl ? (
                <a
                  href={`/api/tickets/${ticket.id}/download-sample`}
                  download
                  className="flex items-center justify-between p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/20 hover:from-[#0D1164]/10 hover:to-[#640D5F]/10 transition-all duration-300 group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white rounded-lg border border-[#0D1164]/20">
                      <FileText className="h-4 w-4 text-[#0D1164]" />
                    </div>
                    <span className="text-[#0D1164] font-medium">
                      العينة المجانية
                    </span>
                  </div>
                  <Download className="h-4 w-4 text-[#0D1164] group-hover:text-[#EA2264] transition-colors" />
                </a>
              ) : (
                <div className="text-center py-6">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 flex items-center justify-center mx-auto mb-3">
                    <FileText className="h-6 w-6 text-[#0D1164]" />
                  </div>
                  <p className="text-[#640D5F] text-sm">
                    لم يتم رفع العينة بعد
                  </p>
                </div>
              )}

              {ticket.finalFileUrl && ticket.status === "DELIVERED" ? (
                <a
                  href={`/api/tickets/${ticket.id}/download-final`}
                  download
                  className="flex items-center justify-between p-4 bg-gradient-to-r from-[#EA2264]/5 to-[#F78D60]/5 rounded-lg border border-[#EA2264]/20 hover:from-[#EA2264]/10 hover:to-[#F78D60]/10 transition-all duration-300 group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white rounded-lg border border-[#EA2264]/20">
                      <FileText className="h-4 w-4 text-[#EA2264]" />
                    </div>
                    <span className="text-[#EA2264] font-medium">
                      الملف النهائي
                    </span>
                  </div>
                  <Download className="h-4 w-4 text-[#EA2264] group-hover:text-[#0D1164] transition-colors" />
                </a>
              ) : (
                <div className="text-center py-6">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 flex items-center justify-center mx-auto mb-3">
                    <FileText className="h-6 w-6 text-[#EA2264]" />
                  </div>
                  <p className="text-[#640D5F] text-sm">
                    {ticket.status === "DELIVERED"
                      ? "الملف النهائي غير متوفر"
                      : "في انتظار اكتمال الطلب"}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Payments Card */}
          {ticket.payments.length > 0 && (
            <div className="bg-white rounded-xl shadow-lg border border-[#0D1164]/10 overflow-hidden">
              <div className="bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 p-6 border-b border-[#0D1164]/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                    <CreditCard className="h-6 w-6 text-white" />
                  </div>
                  <h2 className="text-xl font-bold text-[#0D1164]">
                    معلومات الدفع
                  </h2>
                </div>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {ticket.payments.map((payment) => (
                    <div
                      key={payment.id}
                      className="p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold text-[#0D1164]">
                            {payment.amount} جنيه
                          </p>
                          <p className="text-sm text-[#640D5F]">
                            {payment.method}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            payment.status === "CONFIRMED"
                              ? "bg-green-100 text-green-800 border border-green-200"
                              : "bg-yellow-100 text-yellow-800 border border-yellow-200"
                          }`}
                        >
                          {payment.status === "CONFIRMED"
                            ? "مؤكد"
                            : "في الانتظار"}
                        </span>
                      </div>
                      {payment.createdAt && (
                        <p className="text-xs text-[#640D5F] mt-2">
                          {formatDistanceToNow(new Date(payment.createdAt), {
                            addSuffix: true,
                            locale: ar,
                          })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
