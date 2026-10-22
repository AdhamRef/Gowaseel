import { FileText, Clock, CheckCircle, DollarSign, Users, TrendingUp } from "lucide-react"
import { prisma } from "@/lib/prisma"

export async function AdminStats() {
  const [ticketStats, totalRevenue, totalUsers] = await Promise.all([
    prisma.ticket.groupBy({
      by: ["status"],
      _count: { status: true },
    }),
    prisma.payment.aggregate({
      where: { status: "CONFIRMED" },
      _sum: { amount: true },
    }),
    prisma.user.count({
      where: { role: "CLIENT" },
    }),
  ])

  const totalTickets = ticketStats.reduce((acc, stat) => acc + stat._count.status, 0)
  const pendingTickets = ticketStats.find((s) => s.status === "PENDING")?._count.status || 0
  const completedTickets = ticketStats.find((s) => s.status === "DELIVERED")?._count.status || 0
  const inProgressTickets = totalTickets - pendingTickets - completedTickets

  const statCards = [
    {
      title: "إجمالي الطلبات",
      value: totalTickets,
      icon: FileText,
      gradient: "linear-gradient(to right, #0D1164, #640D5F)",
      bgColor: "bg-[#0D1164]/20",
    },
    {
      title: "في الانتظار",
      value: pendingTickets,
      icon: Clock,
      gradient: "linear-gradient(to right, #EA2264, #F78D60)",
      bgColor: "bg-[#EA2264]/20",
    },
    {
      title: "قيد المعالجة",
      value: inProgressTickets,
      icon: TrendingUp,
      gradient: "linear-gradient(to right, #0D1164, #640D5F)",
      bgColor: "bg-[#0D1164]/20",
    },
    {
      title: "مكتملة",
      value: completedTickets,
      icon: CheckCircle,
      gradient: "linear-gradient(to right, #EA2264, #F78D60)",
      bgColor: "bg-[#EA2264]/20",
    },
    {
      title: "إجمالي الإيرادات",
      value: totalRevenue._sum.amount || 0,
      icon: DollarSign,
      gradient: "linear-gradient(to right, #0D1164, #640D5F)",
      bgColor: "bg-[#0D1164]/20",
      suffix: " ج.م",
    },
    {
      title: "العملاء",
      value: totalUsers,
      icon: Users,
      gradient: "linear-gradient(to right, #EA2264, #F78D60)",
      bgColor: "bg-[#EA2264]/20",
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 border-b border-gray-300">
      {statCards.map((card, index) => {
        const IconComponent = card.icon
        return (
          <div
            key={index}
            className={`border-r border-gray-300 bg-white overflow-hidden ${
              index === statCards.length - 1 ? "border-r-0" : ""
            }`}
          >
            <div className={card.bgColor + " h-2"}></div>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-medium text-[#0D1164]">{card.title}</h3>
                <div className={card.bgColor + " p-2 rounded-full"}>
                  <IconComponent
                    className="h-4 w-4"
                    style={{
                      background: card.gradient,
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  />
                </div>
              </div>
              <div
                className="text-2xl font-bold"
                style={{
                  background: card.gradient,
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                {card.value}
                {card.suffix || ""}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
