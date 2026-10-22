"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  ArrowRight,
  Upload,
  MessageSquare,
  DollarSign,
  User,
  Clock,
  FileText,
  Info,
  Phone,
  Mail,
  Building,
  MapPin,
  Target,
  ShoppingCart,
  AlertCircle,
  CheckCircle,
  XCircle,
  Download,
  Send,
  Calendar,
  BarChart3,
  Users,
  FileCheck,
  CreditCard,
  Truck,
  Sparkles,
  Shield,
  Zap,
  Star
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow, format } from "date-fns";
import { ar } from "date-fns/locale";
import type { Ticket, User as DbUser, Note, Payment } from "@prisma/client";

// Users are passed to the browser: password hashes must never be included.
type UserType = Omit<DbUser, "passwordHash">;
import { FileUpload } from "./file-upload";
import React from "react";

interface AdminTicketDetailsProps {
  ticket: Ticket & {
    client: UserType;
    assignedTo: UserType | null;
    notes: (Note & { user: UserType })[];
    payments: Payment[];
  };
  currentUser: Pick<DbUser, "id" | "name" | "email" | "role">;
}

const statusLabels: Record<string, string> = {
  PENDING: "في الانتظار",
  IN_DISCUSSION: "قيد المناقشة",
  SAMPLE_SENT: "تم إرسال العينة",
  AWAITING_PAYMENT: "في انتظار الدفع",
  PAID: "تم الدفع",
  DELIVERED: "تم التسليم",
  CLOSED: "مغلق",
};

const statusColors: Record<string, string> = {
  PENDING: "bg-gradient-to-r from-[#F78D60]/20 to-[#EA2264]/20 text-[#640D5F] border-[#F78D60]",
  IN_DISCUSSION: "bg-gradient-to-r from-[#0D1164]/20 to-[#640D5F]/20 text-[#0D1164] border-[#0D1164]",
  SAMPLE_SENT: "bg-gradient-to-r from-[#640D5F]/20 to-[#EA2264]/20 text-[#640D5F] border-[#640D5F]",
  AWAITING_PAYMENT: "bg-gradient-to-r from-[#EA2264]/20 to-[#F78D60]/20 text-[#EA2264] border-[#EA2264]",
  PAID: "bg-green-50 text-green-700 border-green-300",
  DELIVERED: "bg-green-50 text-green-700 border-green-300",
  CLOSED: "bg-gray-100 text-gray-700 border-gray-300",
};

const statusIcons: Record<string, React.ElementType> = {
  PENDING: Clock,
  IN_DISCUSSION: MessageSquare,
  SAMPLE_SENT: FileCheck,
  AWAITING_PAYMENT: CreditCard,
  PAID: CheckCircle,
  DELIVERED: Truck,
  CLOSED: XCircle
};

const paymentStatusLabels = {
  PENDING: "في الانتظار",
  CONFIRMED: "مؤكد",
  FAILED: "فاشل"
};

const paymentStatusColors = {
  PENDING: "bg-gradient-to-r from-[#F78D60]/20 to-[#EA2264]/20 text-[#640D5F]",
  CONFIRMED: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700"
};

export function AdminTicketDetails({
  ticket,
  currentUser,
}: AdminTicketDetailsProps) {
  const [newNote, setNewNote] = useState("");
  const [priceQuote, setPriceQuote] = useState(
    ticket.priceQuoted?.toString() || ""
  );
  const [newStatus, setNewStatus] = useState(ticket.status);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', content: '' });
  const [activeTab, setActiveTab] = useState("overview");

  const handleAddNote = async () => {
    if (!newNote.trim()) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/tickets/${ticket.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: newNote }),
      });

      if (response.ok) {
        setNewNote("");
        setMessage({ type: 'success', content: 'تم إضافة الملاحظة بنجاح' });
        setTimeout(() => window.location.reload(), 1000);
      } else {
        setMessage({ type: 'error', content: 'حدث خطأ في إضافة الملاحظة' });
      }
    } catch (error) {
      setMessage({ type: 'error', content: 'حدث خطأ في إضافة الملاحظة' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePrice = async () => {
    if (!priceQuote) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/tickets/${ticket.id}/price`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceQuoted: Number.parseFloat(priceQuote) }),
      });

      if (response.ok) {
        setMessage({ type: 'success', content: 'تم تحديث السعر بنجاح' });
        setTimeout(() => window.location.reload(), 1000);
      } else {
        setMessage({ type: 'error', content: 'حدث خطأ في تحديث السعر' });
      }
    } catch (error) {
      setMessage({ type: 'error', content: 'حدث خطأ في تحديث السعر' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (newStatus === ticket.status) return;

    setIsLoading(true);
    try {
      const response = await fetch(`/api/admin/tickets/${ticket.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        setMessage({ type: 'success', content: 'تم تحديث الحالة بنجاح' });
        setTimeout(() => window.location.reload(), 1000);
      } else {
        setMessage({ type: 'error', content: 'حدث خطأ في تحديث الحالة' });
      }
    } catch (error) {
      setMessage({ type: 'error', content: 'حدث خطأ في تحديث الحالة' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUploadSuccess = () => {
    setMessage({ type: 'success', content: 'تم رفع الملف بنجاح' });
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  const downloadFile = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const StatusBadge = ({ status }: { status: string }) => {
    const StatusIcon = statusIcons[status];
    return (
      <Badge className={`${statusColors[status]} flex items-center gap-2 py-2 px-4 border font-medium`}>
        <StatusIcon className="h-4 w-4" />
        {statusLabels[status]}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-xl p-6 text-white shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/admin">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 flex items-center gap-2">
                <ArrowRight className="h-4 w-4" />
                العودة للوحة الإدارة
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{ticket.title}</h1>
              <p className="text-white/80">رقم الطلب: {ticket.id.slice(-8)}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-white/10 backdrop-blur border border-white/20 rounded-lg p-3">
              <StatusBadge status={ticket.status} />
            </div>
            <div className="text-sm text-white/80 flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {format(new Date(ticket.createdAt), "yyyy/MM/dd", { locale: ar })}
            </div>
          </div>
        </div>
      </div>

      {/* Alert Message */}
      {message.content && (
        <Alert variant={message.type === 'success' ? 'default' : 'destructive'} className="border-[#0D1164]/20">
          {message.type === 'success' ? (
            <CheckCircle className="h-4 w-4 text-green-600" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <AlertTitle className="text-[#0D1164]">{message.type === 'success' ? 'تم بنجاح' : 'خطأ'}</AlertTitle>
          <AlertDescription className="text-[#640D5F]">{message.content}</AlertDescription>
        </Alert>
      )}

      {/* Main Content Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full" dir="rtl">
        <TabsList className="grid w-full grid-cols-4 mb-6 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 p-1 rounded-xl border border-[#0D1164]/20">
          <TabsTrigger 
            value="overview" 
            className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#0D1164] data-[state=active]:to-[#640D5F] data-[state=active]:text-white"
          >
            <Info className="h-4 w-4" />
            نظرة عامة
          </TabsTrigger>
          <TabsTrigger 
            value="client" 
            className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#0D1164] data-[state=active]:to-[#640D5F] data-[state=active]:text-white"
          >
            <User className="h-4 w-4" />
            بيانات العميل
          </TabsTrigger>
          <TabsTrigger 
            value="files" 
            className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#0D1164] data-[state=active]:to-[#640D5F] data-[state=active]:text-white"
          >
            <FileText className="h-4 w-4" />
            الملفات
          </TabsTrigger>
          <TabsTrigger 
            value="activity" 
            className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-[#0D1164] data-[state=active]:to-[#640D5F] data-[state=active]:text-white"
          >
            <BarChart3 className="h-4 w-4" />
            النشاط
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Order Details Card */}
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                    <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                      <ShoppingCart className="h-5 w-5 text-white" />
                    </div>
                    تفاصيل الطلب
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <Label className="text-sm font-medium text-[#0D1164] mb-2 block">التخصص</Label>
                        <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                          <Building className="h-4 w-4 text-[#640D5F]" />
                          <span className="text-[#0D1164]">{ticket.industry}</span>
                        </div>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-[#0D1164] mb-2 block">المناطق</Label>
                        <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                          <MapPin className="h-4 w-4 text-[#640D5F]" />
                          <span className="text-[#0D1164]">{ticket.cities.join(", ")}</span>
                        </div>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-[#0D1164] mb-2 block">الدولة</Label>
                        <div className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                          <span className="text-[#0D1164]">{ticket.country}</span>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {ticket.quantity && (
                        <div>
                          <Label className="text-sm font-medium text-[#0D1164] mb-2 block">الكمية المطلوبة</Label>
                          <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 rounded-lg border border-[#EA2264]/20">
                            <Target className="h-4 w-4 text-[#EA2264]" />
                            <span className="text-[#640D5F]">{ticket.quantity} عميل</span>
                          </div>
                        </div>
                      )}
                      <div>
                        <Label className="text-sm font-medium text-[#0D1164] mb-2 block">تاريخ الإنشاء</Label>
                        <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                          <Calendar className="h-4 w-4 text-[#640D5F]" />
                          <span className="text-[#0D1164]">
                            {format(new Date(ticket.createdAt), "yyyy/MM/dd HH:mm", { locale: ar })}
                          </span>
                        </div>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-[#0D1164] mb-2 block">آخر تحديث</Label>
                        <div className="flex items-center gap-2 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                          <Clock className="h-4 w-4 text-[#640D5F]" />
                          <span className="text-[#0D1164]">
                            {formatDistanceToNow(new Date(ticket.updatedAt), {
                              addSuffix: true,
                              locale: ar,
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-6">
                    <Label className="text-sm font-medium text-[#0D1164] mb-2 block">تفاصيل الطلب</Label>
                    <div className="p-4 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                      <p className="text-[#640D5F] leading-relaxed">{ticket.details}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Notes Card */}
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                    <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                      <MessageSquare className="h-5 w-5 text-white" />
                    </div>
                    الملاحظات والتحديثات
                  </CardTitle>
                  <CardDescription className="text-[#640D5F]">سجل الملاحظات والمحادثات حول هذا الطلب</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[#0D1164] font-medium">إضافة ملاحظة جديدة</Label>
                      <Textarea
                        value={newNote}
                        onChange={(e) => setNewNote(e.target.value)}
                        placeholder="اكتب ملاحظة للعميل أو للفريق..."
                        className="min-h-24 border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20 text-right"
                      />
                      <div className="flex justify-end">
                        <Button
                          onClick={handleAddNote}
                          disabled={isLoading || !newNote.trim()}
                          className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] hover:from-[#640D5F] hover:to-[#EA2264] text-white shadow-lg hover:shadow-xl transition-all duration-300 flex items-center gap-2"
                        >
                          <Send className="h-4 w-4" />
                          إضافة ملاحظة
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-4 mt-6">
                      {ticket.notes.length > 0 ? (
                        ticket.notes.map((note) => (
                          <div
                            key={note.id}
                            className="border-r-4 border-gradient-to-b from-[#0D1164] to-[#640D5F] pr-4 py-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg shadow-sm border border-[#0D1164]/10"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-full">
                                  <User className="h-4 w-4 text-white" />
                                </div>
                                <div>
                                  <span className="text-sm font-medium text-[#0D1164]">{note.user.name}</span>
                                  <Badge variant="outline" className="text-xs mr-2 border-[#640D5F] text-[#640D5F]">
                                    {note.user.role === "ADMIN" ? "مدير" : "مشغل"}
                                  </Badge>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 text-xs text-[#640D5F]">
                                <Clock className="h-3 w-3" />
                                {formatDistanceToNow(new Date(note.createdAt), {
                                  addSuffix: true,
                                  locale: ar,
                                })}
                              </div>
                            </div>
                            <p className="text-sm text-[#640D5F] pr-4">{note.text}</p>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8 text-[#640D5F]">
                          <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
                          <p>لا توجد ملاحظات حتى الآن</p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Management Sidebar */}
            <div className="space-y-6">
              {/* Order Management Card */}
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                    <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                      <BarChart3 className="h-5 w-5 text-white" />
                    </div>
                    إدارة الطلب
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="space-y-3">
                    <Label className="text-[#0D1164] font-medium">تحديث حالة الطلب</Label>
                    <Select value={newStatus} onValueChange={(v) => setNewStatus(v as typeof newStatus)}>
                      <SelectTrigger className="border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20">
                        <SelectValue placeholder="اختر الحالة" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            <div className="flex items-center gap-2">
                              {React.createElement(statusIcons[value], { className: "h-4 w-4" })}
                              {label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={handleUpdateStatus}
                      disabled={isLoading || newStatus === ticket.status}
                      className="w-full bg-gradient-to-r from-[#0D1164] to-[#640D5F] hover:from-[#640D5F] hover:to-[#0D1164] text-white shadow-lg hover:shadow-xl transition-all duration-300"
                    >
                      تحديث الحالة
                    </Button>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-[#0D1164]/10">
                    <Label className="flex items-center gap-2 text-[#0D1164] font-medium">
                      <DollarSign className="h-4 w-4" />
                      السعر المقترح (جنيه)
                    </Label>
                    <Input
                      type="number"
                      value={priceQuote}
                      onChange={(e) => setPriceQuote(e.target.value)}
                      placeholder="أدخل السعر"
                      className="border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20 text-right"
                    />
                    <Button
                      onClick={handleUpdatePrice}
                      disabled={isLoading || !priceQuote}
                      className="w-full bg-gradient-to-r from-[#EA2264] to-[#F78D60] hover:from-[#640D5F] hover:to-[#EA2264] text-white shadow-lg hover:shadow-xl transition-all duration-300"
                    >
                      تحديث السعر
                    </Button>
                  </div>

                  {ticket.priceQuoted && (
                    <div className="p-4 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg border border-[#0D1164]/20">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-[#0D1164]">السعر الحالي:</span>
                        <span className="text-lg font-bold text-[#640D5F]">{ticket.priceQuoted} جنيه</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Quick Actions Card */}
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="text-lg text-[#0D1164] flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    إجراءات سريعة
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 pt-4">
                  <Button variant="outline" className="w-full justify-start border-[#0D1164]/20 hover:bg-gradient-to-r hover:from-[#0D1164]/10 hover:to-[#640D5F]/10 text-[#640D5F]">
                    إرسال إشعار للعميل
                  </Button>
                  <Button variant="outline" className="w-full justify-start border-[#0D1164]/20 hover:bg-gradient-to-r hover:from-[#0D1164]/10 hover:to-[#640D5F]/10 text-[#640D5F]">
                    تسجيل دفعة جديدة
                  </Button>
                  <Button variant="outline" className="w-full justify-start border-[#0D1164]/20 hover:bg-gradient-to-r hover:from-[#0D1164]/10 hover:to-[#640D5F]/10 text-[#640D5F]">
                    تخصيص لمشغل آخر
                  </Button>
                  <Button variant="destructive" className="w-full justify-start bg-red-500 hover:bg-red-600">
                    إغلاق الطلب
                  </Button>
                </CardContent>
              </Card>

              {/* Assigned To Card */}
              {ticket.assignedTo && (
                <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                  <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                    <CardTitle className="text-lg text-[#0D1164] flex items-center gap-2">
                      <Shield className="h-5 w-5" />
                      المشغل المسؤول
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-full">
                        <User className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="font-medium text-[#0D1164]">{ticket.assignedTo.name}</p>
                        <p className="text-sm text-[#640D5F]">{ticket.assignedTo.email}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Client Tab */}
        <TabsContent value="client">
          <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
              <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                  <User className="h-5 w-5 text-white" />
                </div>
                معلومات العميل
              </CardTitle>
              <CardDescription className="text-[#640D5F]">البيانات الكاملة للعميل وصاحب الطلب</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-medium text-[#0D1164] border-b border-[#0D1164]/20 pb-2 flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    المعلومات الأساسية
                  </h3>
                  
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <User className="h-5 w-5 text-[#640D5F]" />
                    <div>
                      <Label className="text-sm font-medium text-[#0D1164]">الاسم</Label>
                      <p className="text-[#640D5F]">{ticket.client.name || "غير متوفر"}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <Mail className="h-5 w-5 text-[#640D5F]" />
                    <div>
                      <Label className="text-sm font-medium text-[#0D1164]">البريد الإلكتروني</Label>
                      <p className="text-[#640D5F]">{ticket.client.email}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <Phone className="h-5 w-5 text-[#640D5F]" />
                    <div>
                      <Label className="text-sm font-medium text-[#0D1164]">رقم الهاتف</Label>
                      <p className="text-[#640D5F]">{ticket.client.phone || "غير متوفر"}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <Building className="h-5 w-5 text-[#640D5F]" />
                    <div>
                      <Label className="text-sm font-medium text-[#0D1164]">المنصب</Label>
                      <p className="text-[#640D5F]">{ticket.client.position || "غير متوفر"}</p>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <h3 className="font-medium text-[#0D1164] border-b border-[#0D1164]/20 pb-2 flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    معلومات العمل
                  </h3>
                  
                  <div className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <Label className="text-sm font-medium text-[#0D1164]">المجال / الصناعة</Label>
                    <p className="text-[#640D5F]">{ticket.client.company || "غير محدد"}</p>
                  </div>
                  
                  {ticket.client.targetCustomers && ticket.client.targetCustomers.length > 0 && (
                    <div className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                      <Label className="text-sm font-medium text-[#0D1164]">نوع العملاء المستهدفين</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {ticket.client.targetCustomers.map((target, index) => (
                          <Badge key={index} className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white text-xs">
                            {target}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {ticket.client.coreProducts && ticket.client.coreProducts.length > 0 && (
                    <div className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                      <Label className="text-sm font-medium text-[#0D1164]">المنتجات/الخدمات الأساسية</Label>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {ticket.client.coreProducts.map((product, index) => (
                          <Badge key={index} variant="outline" className="text-xs border-[#640D5F] text-[#640D5F]">
                            {product}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10">
                    <Label className="text-sm font-medium text-[#0D1164]">حالة التسجيل</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className={ticket.client.hasCompletedOnboarding ? "bg-green-100 text-green-700" : "bg-gradient-to-r from-[#EA2264]/20 to-[#F78D60]/20 text-[#640D5F]"}>
                        {ticket.client.hasCompletedOnboarding ? "مكتمل" : "غير مكتمل"}
                      </Badge>
                      <span className="text-sm text-[#640D5F]">تسجيل الملف الشخصي</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Files Tab */}
        <TabsContent value="files">
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                  <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                    <Upload className="h-5 w-5 text-white" />
                  </div>
                  رفع العينة المجانية
                </CardTitle>
                <CardDescription className="text-[#640D5F]">ارفع ملف العينة لإرسالها إلى العميل للموافقة</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <FileUpload
                  ticketId={ticket.id}
                  type="sample"
                  onUploadSuccess={handleUploadSuccess}
                />
                
                {ticket.sampleFileUrl && (
                  <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-green-100 border border-green-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                        <span className="font-medium text-green-700">تم رفع العينة المجانية</span>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => downloadFile(ticket.sampleFileUrl ?? "", `sample-${ticket.id}`)}
                        className="flex items-center gap-1 border-green-300 text-green-700 hover:bg-green-50"
                      >
                        <Download className="h-4 w-4" />
                        تحميل
                      </Button>
                    </div>
                    <p className="text-sm text-green-600 mt-2">
                      تم الرفع في: {format(new Date(ticket.updatedAt), "yyyy/MM/dd HH:mm", { locale: ar })}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
              <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                  <div className="p-2 bg-gradient-to-r from-[#EA2264] to-[#F78D60] rounded-lg">
                    <Upload className="h-5 w-5 text-white" />
                  </div>
                  رفع الملف النهائي
                </CardTitle>
                <CardDescription className="text-[#640D5F]">ارفع الملف النهائي بعد تأكيد الدفع وموافقة العميل</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <FileUpload
                  ticketId={ticket.id}
                  type="final"
                  onUploadSuccess={handleUploadSuccess}
                />
                
                {ticket.finalFileUrl && (
                  <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-green-100 border border-green-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                        <span className="font-medium text-green-700">تم رفع الملف النهائي</span>
                      </div>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => downloadFile(ticket.finalFileUrl ?? "", `final-${ticket.id}`)}
                        className="flex items-center gap-1 border-green-300 text-green-700 hover:bg-green-50"
                      >
                        <Download className="h-4 w-4" />
                        تحميل
                      </Button>
                    </div>
                    <p className="text-sm text-green-600 mt-2">
                      تم الرفع في: {format(new Date(ticket.updatedAt), "yyyy/MM/dd HH:mm", { locale: ar })}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="text-lg text-[#0D1164] flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    سجل النشاط
                  </CardTitle>
                  <CardDescription className="text-[#640D5F]">التسلسل الزمني للأحداث والأنشطة على هذا الطلب</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    {ticket.notes.map((note) => (
                      <div key={note.id} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-full">
                            <User className="h-4 w-4 text-white" />
                          </div>
                          <div className="w-0.5 h-full bg-gradient-to-b from-[#0D1164] to-[#640D5F] my-1"></div>
                        </div>
                        <div className="flex-1 pb-4">
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-medium text-[#0D1164]">{note.user.name}</span>
                            <span className="text-xs text-[#640D5F]">
                              {format(new Date(note.createdAt), "yyyy/MM/dd HH:mm", { locale: ar })}
                            </span>
                          </div>
                          <p className="text-sm text-[#640D5F]">{note.text}</p>
                          <Badge variant="outline" className="text-xs mt-2 border-[#640D5F] text-[#640D5F]">
                            {note.user.role === "ADMIN" ? "مدير" : "مشغل"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                    
                    {ticket.notes.length === 0 && (
                      <div className="text-center py-8 text-[#640D5F]">
                        <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
                        <p>لا توجد أنشطة مسجلة حتى الآن</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
            
            <div>
              {/* Payments Card */}
              {ticket.payments.length > 0 && (
                <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                  <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                    <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                      <div className="p-2 bg-gradient-to-r from-[#EA2264] to-[#F78D60] rounded-lg">
                        <CreditCard className="h-5 w-5 text-white" />
                      </div>
                      مدفوعات الطلب
                    </CardTitle>
                    <CardDescription className="text-[#640D5F]">سجل المدفوعات المرتبطة بهذا الطلب</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-4">
                    <div className="space-y-3">
                      {ticket.payments.map((payment) => (
                        <div
                          key={payment.id}
                          className="p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg border border-[#0D1164]/10"
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <p className="font-medium text-[#0D1164]">{payment.amount} جنيه</p>
                              <p className="text-xs text-[#640D5F]">{payment.method}</p>
                            </div>
                            <Badge className={paymentStatusColors[payment.status]}>
                              {paymentStatusLabels[payment.status]}
                            </Badge>
                          </div>
                          {payment.reference && (
                            <p className="text-xs text-[#640D5F] mt-1">
                              المرجع: {payment.reference}
                            </p>
                          )}
                          <p className="text-xs text-[#640D5F] mt-2">
                            {format(new Date(payment.createdAt), "yyyy/MM/dd HH:mm", { locale: ar })}
                          </p>
                        </div>
                      ))}
                    </div>
                    
                    <div className="mt-4 p-3 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg border border-[#0D1164]/20">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-[#0D1164]">المبلغ الإجمالي:</span>
                        <span className="font-bold text-[#640D5F]">
                          {ticket.payments.reduce((sum, payment) => sum + payment.amount, 0)} جنيه
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Statistics Card */}
              <Card className="!pt-0 !pb-6 border-[#0D1164]/20 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 py-4 border-b border-[#0D1164]/20">
                  <CardTitle className="flex items-center gap-2 text-lg text-[#0D1164]">
                    <div className="p-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] rounded-lg">
                      <Star className="h-5 w-5 text-white" />
                    </div>
                    إحصائيات الطلب
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                    <span className="text-sm text-[#640D5F]">عدد الملاحظات</span>
                    <Badge className="bg-gradient-to-r from-[#0D1164] to-[#640D5F] text-white">
                      {ticket.notes.length}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 rounded-lg">
                    <span className="text-sm text-[#640D5F]">عدد المدفوعات</span>
                    <Badge className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] text-white">
                      {ticket.payments.length}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-gradient-to-r from-[#0D1164]/5 to-[#640D5F]/5 rounded-lg">
                    <span className="text-sm text-[#640D5F]">أيام النشاط</span>
                    <Badge className="bg-gradient-to-r from-[#0D1164] to-[#640D5F] text-white">
                      {Math.ceil((new Date().getTime() - new Date(ticket.createdAt).getTime()) / (1000 * 3600 * 24))}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}