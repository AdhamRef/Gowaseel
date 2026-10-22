import Link from "next/link"
import { requireAuth } from "@/lib/auth-utils"
import TicketsList from "@/components/dashboard/tickets-list"
import { DashboardStats } from "@/components/dashboard/dashboard-stats"
import { PageHeader } from "@/components/app/ui-states"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/prisma"

export default async function ManualRequestsPage() {
  const user = await requireAuth()

  let tickets: unknown[] = []
  try {
    tickets = await prisma.ticket.findMany({
      where: { clientId: user.id },
      include: {
        // Never ship password hashes to client components.
        client: { omit: { passwordHash: true } },
        payments: true,
      },
      orderBy: { createdAt: "desc" },
    })
  } catch (error) {
    console.error("Failed to fetch tickets:", error)
    tickets = []
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="طلبات الداتا اليدوية (الخدمة القديمة)"
        description="دي الطلبات اللي بتتجهز يدويًا من فريقنا. للبحث الفوري بالكريدت استخدم «بحث جديد»."
        actions={
          <Button asChild>
            <Link href="/request">اعمل طلب جديد</Link>
          </Button>
        }
      />
      <DashboardStats userId={user.id} />
      <TicketsList tickets={tickets} />
    </div>
  )
}
