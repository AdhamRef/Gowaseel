// lib/auth.ts
import bcrypt from "bcryptjs"
import type { NextAuthOptions } from "next-auth"
import type { Provider } from "next-auth/providers/index"
import CredentialsProvider from "next-auth/providers/credentials"
import GoogleProvider from "next-auth/providers/google"
import { prisma } from "@/lib/prisma"
import { Role } from "@prisma/client"

const providers: Provider[] = []

// Google sign-in is only offered when it is configured.
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  )
}

providers.push(
  CredentialsProvider({
    name: "credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      if (!credentials?.email || !credentials?.password) return null
      const email = credentials.email.trim().toLowerCase()

      const user = await prisma.user.findUnique({
        where: { email },
      })
      if (!user || !user.passwordHash) return null
      if (user.deletedAt || (user.accountStatus && user.accountStatus !== "ACTIVE")) return null

      const isPasswordValid = await bcrypt.compare(credentials.password, user.passwordHash)
      if (!isPasswordValid) return null

      await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {})

      // ✅ لازم نرجع MongoDB id من الـ DB
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        image: user.image,
        hasCompletedOnboarding: user.hasCompletedOnboarding,
      }
    },
  }),
)

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  providers,

  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        try {
          if (!user.email) return false
          const email = user.email.toLowerCase()

          let existingUser = await prisma.user.findUnique({
            where: { email },
          })

          if (!existingUser) {
            existingUser = await prisma.user.create({
              data: {
                name: user.name || "مستخدم جوجل",
                email,
                image: user.image || null,
                passwordHash: null,
                emailVerified: new Date(),
                role: Role.CLIENT,
                hasCompletedOnboarding: false,
                accountStatus: "ACTIVE",
              },
            })

            user.isNewUser = true
            user.hasCompletedOnboarding = false
            // Funnel: Google sign-up = registration_completed (+ attribution, identity stitching).
            try {
              const { cookies } = await import("next/headers")
              const jar = await cookies()
              const { onRegistered } = await import("@/server/analytics/ingest")
              await onRegistered(existingUser.id, (n) => jar.get(n)?.value, "google")
            } catch {
              // outside a request scope — analytics is best-effort
            }
          } else {
            if (existingUser.deletedAt || (existingUser.accountStatus && existingUser.accountStatus !== "ACTIVE")) return false
            user.isNewUser = false
            user.hasCompletedOnboarding = existingUser.hasCompletedOnboarding
          }

          // ✅ دايمًا نربط user.id بالـ MongoDB id
          user.id = existingUser.id
          user.role = existingUser.role

          return true
        } catch (error) {
          console.error("Google sign in error:", error)
          return false
        }
      }
      return true
    },

    async jwt({ token, user, trigger }) {
      // ✅ Initial login
      if (user) {
        token.id = user.id // هنا الـ MongoDB id
        token.email = user.email
        token.role = user.role
        token.hasCompletedOnboarding = user.hasCompletedOnboarding
        if (user.isNewUser !== undefined) token.isNewUser = user.isNewUser
      }

      // ✅ Refresh token data from DB when the client calls update()
      if (token?.email && trigger === "update") {
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          select: { id: true, role: true, hasCompletedOnboarding: true },
        })

        if (dbUser) {
          token.id = dbUser.id
          token.role = dbUser.role
          token.hasCompletedOnboarding = dbUser.hasCompletedOnboarding
        }
      }

      return token
    },

    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string // MongoDB ObjectId
        session.user.role = token.role
        session.user.hasCompletedOnboarding = token.hasCompletedOnboarding as boolean
        session.user.isNewUser = token.isNewUser as boolean
      }
      return session
    },

    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`
      if (url.startsWith(baseUrl)) return url
      // Never redirect to foreign origins (open-redirect protection).
      return baseUrl
    },
  },

  pages: {
    signIn: "/auth/signin",
    error: "/auth/signin",
  },

  // NextAuth defaults: httpOnly, SameSite=Lax, Secure + __Secure- prefix on HTTPS.
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
}
