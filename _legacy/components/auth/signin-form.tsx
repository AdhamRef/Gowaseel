"use client"

import type React from "react"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import { Mail } from "lucide-react"

export function SignInForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (result?.error) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة")
      } else {
        router.push("/dashboard")
        router.refresh()
      }
    } catch (error) {
      setError("حدث خطأ في تسجيل الدخول")
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true)
    setError("")

    try {
      await signIn("google", {
        callbackUrl: "/request",
        redirect: true,
      })
    } catch (error) {
      setError("حدث خطأ في تسجيل الدخول بجوجل")
    } finally {
      setIsGoogleLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto shadow-lg border-primary/10">
      <CardHeader className="text-center space-y-4">
        <CardTitle className="text-3xl font-bold text-primary">تسجيل الدخول</CardTitle>
        <CardDescription className="text-lg">أدخل بياناتك للوصول إلى حسابك</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full py-6 text-lg border-2 border-primary/20 hover:border-primary/40 hover:bg-primary/5 bg-transparent"
          onClick={handleGoogleSignIn}
          disabled={isGoogleLoading}
        >
          <Mail className="ml-2 h-5 w-5" />
          {isGoogleLoading ? "جاري تسجيل الدخول..." : "تسجيل الدخول بجوجل"}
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
            <Label htmlFor="email" className="text-base font-medium">
              البريد الإلكتروني
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="example@domain.com"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-base font-medium">
              كلمة المرور
            </Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="text-right py-3 text-lg border-2 border-border focus:border-primary"
              placeholder="••••••••"
            />
          </div>

          <Button type="submit" className="w-full py-6 text-lg bg-primary hover:bg-primary/90" disabled={isLoading}>
            {isLoading ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
          </Button>
        </form>

        <div className="text-center text-base">
          <span className="text-muted-foreground">ليس لديك حساب؟ </span>
          <Link href="/auth/signup" className="text-primary hover:text-primary/80 font-medium hover:underline">
            إنشاء حساب جديد
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}
