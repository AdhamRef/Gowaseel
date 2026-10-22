"use client"

import { useParams } from "next/navigation"
import { OrderDetail } from "@/components/dashboard-app/order-detail"

export default function OrderPage() {
  const { orderId } = useParams<{ orderId: string }>()
  return <OrderDetail orderId={orderId} />
}
