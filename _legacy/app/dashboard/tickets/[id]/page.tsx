import { requireAuth } from "@/lib/auth-utils"
import { prisma } from "@/lib/prisma"
import { notFound } from "next/navigation"
import { TicketDetails } from "@/components/dashboard/ticket-details"
import { AuthSessionProvider } from "@/components/providers/session-provider"

interface TicketPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function TicketPage({ params }: TicketPageProps) {
  const user = await requireAuth()

  const ticket = await prisma.ticket.findFirst({
    where: {
      id: (await params).id,
      clientId: user.id,
    },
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
      <div className="min-h-screen bg-background">
        <div className="container max-w-4xl mx-auto py-8 px-4">
          <TicketDetails ticket={ticket} />
        </div>
      </div>
    </AuthSessionProvider>
  )
}
