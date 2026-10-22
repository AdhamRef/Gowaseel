"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import { Mail } from "lucide-react"

export function SignUpForm() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
  })
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")
    setSuccess("")

    if (formData.password !== formData.confirmPassword) {
      setError("كلمات المرور غير متطابقة")
      setIsLoading(false)
      return
    }

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          phone: formData.phone,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول")
        setTimeout(() => {
          router.push("/auth/signin")
        }, 2000)
      } else {
        setError(data.error || "حدث خطأ في إنشاء الحساب")
      }
    } catch (error) {
      setError("حدث خطأ في إنشاء الحساب")
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true)
    setError("")

    try {
      await signIn("google", {
        callbackUrl: "/request",
        redirect: true,
      })
    } catch (error) {
      setError("حدث خطأ في إنشاء الحساب بجوجل")
    } finally {
      setIsGoogleLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto shadow-lg border-primary/10">
      <CardHeader className="text-center space-y-4">
        <CardTitle className="text-3xl font-bold text-primary">إنشاء حساب جديد</CardTitle>
        <CardDescription className="text-lg">أنشئ حسابك للبدء في طلب العملاء المحققين</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-green-200 bg-green-50 text-green-800">
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full py-6 text-lg border-2 border-primary/20 hover:border-primary/40 hover:bg-primary/5 bg-transparent"
          onClick={handleGoogleSignUp}
          disabled={isGoogleLoading}
        >
          <Mail className="ml-2 h-5 w-5" />
          {isGoogleLoading ? "جاري إنشاء الحساب..." : "إنشاء حساب بجوجل"}
        </Button>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">أو</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-base font-medium">
              الاسم الكامل
            </Label>
            <Input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="أدخل اسمك الكامل"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-base font-medium">
              البريد الإلكتروني
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="example@domain.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone" className="text-base font-medium">
              رقم الهاتف (اختياري)
            </Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="+20 1xxxxxxxxx"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-base font-medium">
              كلمة المرور
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="••••••••"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-base font-medium">
              تأكيد كلمة المرور
            </Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" className="w-full py-6 text-lg bg-primary hover:bg-primary/90" disabled={isLoading}>
            {isLoading ? "جاري إنشاء الحساب..." : "إنشاء الحساب"}
          </Button>
        </form>

        <div className="text-center text-base">
          <span className="text-muted-foreground">لديك حساب بالفعل؟ </span>
          <Link href="/auth/signin" className="text-primary hover:text-primary/80 font-medium hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
