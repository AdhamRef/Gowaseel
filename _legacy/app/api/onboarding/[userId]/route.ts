// app/api/onboarding/[userId]/route.ts

import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// Define the request body type based on your form data
interface OnboardingData {
  firstName: string
  lastName: string
  company: string
  position: string
  phone: string
  industry: string
  targetCustomers: string[]
  coreProducts: string[]
  monthlyBudgetRange: 'LESS_THAN_1000' | 'FROM_1000_TO_5000' | 'FROM_5000_TO_20000' | 'FROM_20000_TO_50000' | 'FROM_50000_TO_100000' | 'MORE_THAN_100000'
  leadGoal: 'FAST_SALES' | 'GENERATE_LEADS' | 'BRAND_AWARENESS'
  mainChallenge: 'LOW_INTEREST' | 'NO_TIME_OR_TOOLS' | 'WEAK_ADS_RESULTS' | 'NO_LEADS_SOURCE'
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params

    // Only the signed-in user may read/update their own onboarding profile.
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.id !== userId) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 403 })
    }
    
    // Validate userId
    if (!userId) {
      return NextResponse.json(
        { error: "معرف المستخدم مطلوب" },
        { status: 400 }
      )
    }

    // Parse request body
    const data: OnboardingData = await request.json()

    // Validate required fields
    const { 
      firstName,
      lastName,
      company,
      position,
      phone,
      industry, 
      targetCustomers, 
      coreProducts, 
      monthlyBudgetRange, 
      leadGoal, 
      mainChallenge 
    } = data

    // Validate personal info fields
    if (!firstName?.trim()) {
      return NextResponse.json(
        { error: "الاسم الأول مطلوب" },
        { status: 400 }
      )
    }

    if (!lastName?.trim()) {
      return NextResponse.json(
        { error: "اسم العائلة مطلوب" },
        { status: 400 }
      )
    }

    if (!company?.trim()) {
      return NextResponse.json(
        { error: "اسم الشركة مطلوب" },
        { status: 400 }
      )
    }

    if (!position?.trim()) {
      return NextResponse.json(
        { error: "المسمى الوظيفي مطلوب" },
        { status: 400 }
      )
    }

    if (!phone?.trim()) {
      return NextResponse.json(
        { error: "رقم الهاتف مطلوب" },
        { status: 400 }
      )
    }

    // Validate business info fields
    if (!industry?.trim()) {
      return NextResponse.json(
        { error: "المجال / الصناعة مطلوب" },
        { status: 400 }
      )
    }

    if (!Array.isArray(targetCustomers) || targetCustomers.length === 0) {
      return NextResponse.json(
        { error: "العملاء المستهدفين مطلوب" },
        { status: 400 }
      )
    }

    if (!Array.isArray(coreProducts) || coreProducts.length === 0) {
      return NextResponse.json(
        { error: "المنتجات / الخدمات مطلوبة" },
        { status: 400 }
      )
    }

    if (!monthlyBudgetRange) {
      return NextResponse.json(
        { error: "نطاق الميزانية مطلوب" },
        { status: 400 }
      )
    }

    if (!leadGoal) {
      return NextResponse.json(
        { error: "هدف الليدز مطلوب" },
        { status: 400 }
      )
    }

    if (!mainChallenge) {
      return NextResponse.json(
        { error: "التحدي الأساسي مطلوب" },
        { status: 400 }
      )
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!existingUser) {
      return NextResponse.json(
        { error: "المستخدم غير موجود" },
        { status: 404 }
      )
    }

    // Combine firstName and lastName into name
    const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

    // Update user with onboarding data
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        name: fullName,
        company: company.trim(),
        position: position.trim(),
        phone: phone.trim(),
        industry: industry.trim(),
        targetCustomers,
        coreProducts,
        monthlyBudgetRange,
        leadGoal,
        mainChallenge,
        hasCompletedOnboarding: true,
        updatedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        company: true,
        position: true,
        industry: true,
        targetCustomers: true,
        coreProducts: true,
        monthlyBudgetRange: true,
        leadGoal: true,
        mainChallenge: true,
        hasCompletedOnboarding: true,
        createdAt: true,
        updatedAt: true,
      }
    })

    return NextResponse.json({
      message: "تم حفظ بيانات الإعداد بنجاح",
      user: updatedUser,
    })

  } catch (error) {
    console.error("Onboarding error:", error)
    
    // Handle Prisma errors
    if (error instanceof Error) {
      // Check for Prisma validation errors
      if (error.message.includes('Invalid value')) {
        return NextResponse.json(
          { error: "البيانات المدخلة غير صحيحة" },
          { status: 400 }
        )
      }
    }

    return NextResponse.json(
      { error: "حدث خطأ في حفظ البيانات" },
      { status: 500 }
    )
  }
}

// Optional: GET method to retrieve current onboarding data
export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params

    // Only the signed-in user may read/update their own onboarding profile.
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.id !== userId) {
      return NextResponse.json({ error: "غير مصرح" }, { status: 403 })
    }
    
    if (!userId) {
      return NextResponse.json(
        { error: "معرف المستخدم مطلوب" },
        { status: 400 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        company: true,
        position: true,
        industry: true,
        targetCustomers: true,
        coreProducts: true,
        monthlyBudgetRange: true,
        leadGoal: true,
        mainChallenge: true,
        hasCompletedOnboarding: true,
      }
    })

    if (!user) {
      return NextResponse.json(
        { error: "المستخدم غير موجود" },
        { status: 404 }
      )
    }

    return NextResponse.json({ user })

  } catch (error) {
    console.error("Get onboarding error:", error)
    return NextResponse.json(
      { error: "حدث خطأ في استرجاع البيانات" },
      { status: 500 }
    )
  }
}