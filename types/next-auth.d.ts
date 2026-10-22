import type { Role } from "@prisma/client"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      name?: string | null
      image?: string | null
      role: Role
      hasCompletedOnboarding?: boolean
      isNewUser?: boolean
    }
  }

  interface User {
    role: Role
    hasCompletedOnboarding?: boolean
    isNewUser?: boolean
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string
    role: Role
    hasCompletedOnboarding?: boolean
    isNewUser?: boolean
  }
}
