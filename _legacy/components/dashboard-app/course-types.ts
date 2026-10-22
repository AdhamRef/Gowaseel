export interface CourseLessonSummary {
  id: string
  slug: string
  title: string
  summary: string | null
  kind: string
  durationMin: number | null
  isFreePreview: boolean
  comingSoon: boolean
  completed: boolean
  accessible: boolean
}

export interface CourseOverview {
  course: {
    id: string
    slug: string
    title: string
    subtitle: string | null
    description: string | null
    priceMinor: number
    currency: string
    includedCredits: number
    checkoutEnabled: boolean
    instructorName: string | null
    instructorBio: string | null
  }
  enrolled: boolean
  progress: { completed: number; total: number }
  modules: { id: string; title: string; description: string | null; track: string | null; published: boolean; lessons: CourseLessonSummary[] }[]
}

export interface LessonResponse {
  lesson: {
    id: string
    title: string
    summary: string | null
    kind: string
    body: string | null
    videoUrl: string | null
    templateUrl: string | null
    exercise: string | null
    checklist: string[]
    durationMin: number | null
    moduleTitle: string
    track: string | null
    courseSlug: string
  }
  enrolled: boolean
  progress: { completedAt: string | null; checklistState: Record<string, boolean> | null } | null
  prev: { id: string; title: string } | null
  next: { id: string; title: string } | null
}
