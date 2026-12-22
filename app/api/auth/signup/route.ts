// app/api/auth/signup/route.ts
import bcrypt from "bcryptjs"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { json, route } from "@/server/http"
import { ensureWallet } from "@/server/credits/wallet"
import { AppError } from "@/server/errors"
import { writeAudit } from "@/server/audit"
import { onRegistered, trackServer } from "@/server/analytics/ingest"
import { parseWhatsappChoice } from "@/server/whatsapp"

const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(8).max(128),
  /** Optional WhatsApp/mobile number (Egyptian mobile, any common format; stored as E.164 +20…). */
  phone: z.string().trim().max(24).optional().nullable(),
  /** Phase 1: explicit permission to use that number for payment reminders and "campaign ready" messages only. */
  whatsappOptIn: z.boolean().optional().nullable(),
  // Optional: when omitted the user picks a journey in the onboarding wizard.
  intent: z.enum(["INDIVIDUAL", "BUSINESS"]).optional().nullable(),
  acceptTerms: z.literal(true),
})

export const POST = route(
  async (req) => {
    let body: unknown
    try {
      body = await req.json()
    } catch {
      throw new AppError("VALIDATION_FAILED", "بيانات غير صحيحة")
    }
    const parsed = signupSchema.safeParse(body)
    if (!parsed.success) {
      return json({ error: "تأكد من الاسم والإيميل وإن كلمة السر 8 حروف على الأقل، ووافق على الشروط", details: parsed.error.flatten() }, 400)
    }
    const { name, email, password, intent } = parsed.data
    // Throws VALIDATION_FAILED (details.field = "phone") for a non-Egyptian-mobile number or an opt-in without a number.
    const wa = parseWhatsappChoice(parsed.data.phone, parsed.data.whatsappOptIn)

    // check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email } })
    if (existingUser) {
      return json({ error: "المستخدم موجود بالفعل" }, 400)
    }

    // hash password
    const passwordHash = await bcrypt.hash(password, 12)

    // create user
    const user = await prisma.user.create({
      // Choosing a journey at signup completes onboarding; otherwise the wizard asks.
      data: { name, email, passwordHash, phone: wa.phone, whatsappOptIn: wa.whatsappOptIn, whatsappOptInAt: wa.whatsappOptIn ? new Date() : null, role: "CLIENT", accountStatus: "ACTIVE", primaryIntent: intent ?? null, hasCompletedOnboarding: !!intent },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    })
    await ensureWallet(user.id)
    await writeAudit({ actorId: user.id, entity: "User", entityId: user.id, action: "USER_REGISTERED" })
    await onRegistered(user.id, (n) => req.cookies.get(n)?.value, "email")
    if (wa.whatsappOptIn) await trackServer("whatsapp_opted_in", { userId: user.id, dedupeKey: `whatsapp_opted_in:${user.id}`, props: { placement: "signup" } })

    return json({ message: "تم إنشاء الحساب بنجاح", user })
  },
  { rateLimit: { limit: 5, windowSeconds: 3600, key: "signup" } },
)
