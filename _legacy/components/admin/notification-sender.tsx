"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Send, Mail } from "lucide-react"

interface NotificationSenderProps {
  ticketId: string
}

export function NotificationSender({ ticketId }: NotificationSenderProps) {
  const [type, setType] = useState("")
  const [customMessage, setCustomMessage] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState("")

  const handleSendNotification = async () => {
    if (!type) {
      setMessage("يرجى اختيار نوع الإشعار")
      return
    }

    if (type === "custom" && !customMessage.trim()) {
      setMessage("يرجى كتابة رسالة مخصصة")
      return
    }

    setIsLoading(true)
    setMessage("")

    try {
      const response = await fetch("/api/notifications/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId,
          type,
          customMessage: customMessage.trim(),
        }),
      })

      const result = await response.json()

      if (response.ok) {
        setMessage("تم إرسال الإشعار بنجاح")
        setType("")
        setCustomMessage("")
      } else {
        setMessage(result.error || "حدث خطأ في إرسال الإشعار")
      }
    } catch (error) {
      setMessage("حدث خطأ في إرسال الإشعار")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Mail className="h-5 w-5" />
        <h3 className="text-lg font-semibold">إرسال إشعار للعميل</h3>
      </div>

      {message && (
        <Alert>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label>نوع الإشعار</Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger>
            <SelectValue placeholder="اختر نوع الإشعار" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="custom">رسالة مخصصة</SelectItem>
            <SelectItem value="payment_reminder">تذكير بالدفع</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {type === "custom" && (
        <div className="space-y-2">
          <Label>الرسالة المخصصة</Label>
          <Textarea
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="اكتب رسالتك هنا..."
            className="min-h-20"
          />
        </div>
      )}

      <Button onClick={handleSendNotification} disabled={isLoading || !type} className="w-full">
        <Send className="ml-2 h-4 w-4" />
        {isLoading ? "جاري الإرسال..." : "إرسال الإشعار"}
      </Button>
    </div>
  )
}
