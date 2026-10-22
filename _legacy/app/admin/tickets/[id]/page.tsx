import { requireAdmin } from "@/lib/auth-utils"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { AdminTicketDetails } from "@/components/admin/admin-ticket-details"
import { AuthSessionProvider } from "@/components/providers/session-provider"

interface AdminTicketPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function AdminTicketPage({ params }: AdminTicketPageProps) {
  const user = await requireAdmin()

  const ticket = await prisma.ticket.findUnique({
    where: { id: (await params).id },
    include: {
      client: { omit: { passwordHash: true } },
      assignedTo: { omit: { passwordHash: true } },
      notes: {
        include: {
          user: { omit: { passwordHash: true } },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
      payments: true,
    },
  })

  if (!ticket) {
    notFound()
  }

  return (
    <AuthSessionProvider>
      <div className="min-h-screen bg-gradient-to-br from-[#0D1164]/5 via-white to-[#F78D60]/10">
        <div className="container mx-auto py-8 px-4" dir="rtl">
          <AdminTicketDetails ticket={ticket} currentUser={user} />
        </div>
      </div>
    </AuthSessionProvider>
  )
}