"use client"

import { useParams } from "next/navigation"
import { LessonView } from "@/components/dashboard-app/lesson-view"

export default function LessonPage() {
  const { id } = useParams<{ id: string }>()
  return <LessonView id={id} />
}
