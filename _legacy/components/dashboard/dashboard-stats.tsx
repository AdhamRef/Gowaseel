import { FileText, Clock, CheckCircle, Download, TrendingUp } from "lucide-react"
import { prisma } from "@/lib/prisma"

interface DashboardStatsProps {
  userId: string
}

export async function DashboardStats({ userId }: DashboardStatsProps) {
  const stats = await prisma.ticket.groupBy({
    by: ["status"],
    where: { clientId: userId },
    _count: { status: true },
  })

  const totalTickets = stats.reduce((acc, stat) => acc + stat._count.status, 0)
  const pendingTickets = stats.find((s) => s.status === "PENDING")?._count.status || 0
  const completedTickets = stats.find((s) => s.status === "DELIVERED")?._count.status || 0
  const inProgressTickets = totalTickets - pendingTickets - completedTickets

  const statCards = [
    {
      value: totalTickets,
      icon: FileText,
      gradient: "from-[#0D1164] to-[#640D5F]",
      change: "+12%",
      trend: 'up',
      description: "إجمالي الطلبات المقدمة"
    },
    {
      value: inProgressTickets,
      icon: Clock,
      gradient: "from-[#EA2264] to-[#F78D60]",
      change: "+5%",
      trend: 'up',
      description: "الطلبات قيد المعالجة"
    },
    {
      value: completedTickets,
      icon: CheckCircle,
      gradient: "from-[#0D1164] to-[#640D5F]",
      change: "+8%",
      trend: 'up',
      description: "الطلبات المكتملة"
    },
    {
      value: completedTickets,
      icon: Download,
      gradient: "from-[#EA2264] to-[#F78D60]",
      change: "+3%",
      trend: 'up',
      description: "جاهزة للتحميل"
    }
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
      {statCards.map((card, index) => {
        const IconComponent = card.icon
        return (
          <div key={index} className="bg-white rounded-xl sm:rounded-2xl shadow-sm sm:shadow-md border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 group">
            <div className={`h-1 bg-gradient-to-r ${card.gradient}`}></div>
            <div className="p-3 sm:p-4 lg:p-6">
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl bg-gradient-to-r ${card.gradient} shadow-md`}>
                  <IconComponent className="h-4 w-4 sm:h-5 sm:w-5 lg:h-6 lg:w-6 text-white" />
                </div>
                <div className={`flex items-center gap-1 text-xs sm:text-sm font-medium ${card.trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                  <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4" />
                  {card.change}
                </div>
              </div>
              <div className="space-y-1 sm:space-y-2">
                <h3 className="text-xs sm:text-sm font-medium text-gray-600 leading-tight">{card.description}</h3>
                <div className="text-lg sm:text-xl lg:text-2xl font-bold text-[#0D1164] group-hover:scale-105 transition-transform">
                  {card.value}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}