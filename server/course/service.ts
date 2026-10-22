import type { Prisma } from "@prisma/client"
import { z } from "zod"
import { prisma } from "../db"
import { AppError } from "../errors"
import { writeAudit } from "../audit"

export const DEFAULT_COURSE_SLUG = "gowasel-opportunity-course"

export async function getCourse(slug = DEFAULT_COURSE_SLUG) {
  return prisma.course.findUnique({ where: { slug } })
}

export async function isEnrolled(userId: string, courseId: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId, courseId } } })
  return e?.status === "ACTIVE"
}

/**
 * Public/learner syllabus. Unpublished lessons appear only as titled
 * "coming soon" entries — their content is never sent.
 */
export async function getCourseOverview(slug: string, userId?: string | null) {
  const course = await getCourse(slug)
  if (!course || !course.published) throw new AppError("NOT_FOUND", "الكورس غير متاح")
  const modules = await prisma.courseModule.findMany({
    where: { courseId: course.id },
    orderBy: { order: "asc" },
    include: { lessons: { orderBy: { order: "asc" }, select: { id: true, slug: true, title: true, summary: true, kind: true, durationMin: true, published: true, isFreePreview: true, order: true } } },
  })
  const enrolled = userId ? await isEnrolled(userId, course.id) : false
  const progress = userId && enrolled
    ? await prisma.lessonProgress.findMany({ where: { userId, courseId: course.id }, select: { lessonId: true, completedAt: true } })
    : []
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.lessonId))
  const publishedLessons = modules.flatMap((m) => m.lessons.filter((l) => l.published))
  return {
    course: {
      id: course.id, slug: course.slug, title: course.title, subtitle: course.subtitle, description: course.description,
      priceMinor: course.priceMinor, currency: course.currency, includedCredits: course.includedCredits,
      checkoutEnabled: course.checkoutEnabled, instructorName: course.instructorName, instructorBio: course.instructorBio,
    },
    enrolled,
    progress: { completed: done.size, total: publishedLessons.length },
    modules: modules
      .filter((m) => m.published || m.lessons.length)
      .map((m) => ({
        id: m.id, title: m.title, description: m.description, track: m.track, published: m.published,
        lessons: m.lessons.map((l) => ({ ...l, comingSoon: !l.published || !m.published, completed: done.has(l.id), accessible: l.published && m.published && (enrolled || l.isFreePreview) })),
      })),
  }
}

export async function getLessonForUser(userId: string | null, lessonId: string) {
  if (!/^[a-f0-9]{24}$/.test(lessonId)) throw new AppError("NOT_FOUND", "الدرس غير موجود")
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, include: { module: true, course: true } })
  if (!lesson || !lesson.published || !lesson.module.published || !lesson.course.published) throw new AppError("NOT_FOUND", "الدرس غير موجود")
  const enrolled = userId ? await isEnrolled(userId, lesson.courseId) : false
  if (!enrolled && !lesson.isFreePreview) throw new AppError("FORBIDDEN", "الدرس ده للمشتركين في الكورس")
  const progress = userId ? await prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } }) : null
  const siblings = await prisma.lesson.findMany({ where: { courseId: lesson.courseId, published: true, ...(enrolled ? {} : { isFreePreview: true }) }, orderBy: [{ moduleId: "asc" }, { order: "asc" }], select: { id: true, title: true, moduleId: true, order: true } })
  const modules = await prisma.courseModule.findMany({ where: { courseId: lesson.courseId, published: true }, orderBy: { order: "asc" }, select: { id: true } })
  const moduleOrder = new Map(modules.map((m, i) => [m.id, i]))
  const ordered = siblings.filter((s) => moduleOrder.has(s.moduleId)).sort((a, b) => moduleOrder.get(a.moduleId)! - moduleOrder.get(b.moduleId)! || a.order - b.order)
  const idx = ordered.findIndex((s) => s.id === lesson.id)
  return {
    lesson: {
      id: lesson.id, title: lesson.title, summary: lesson.summary, kind: lesson.kind, body: lesson.body, videoUrl: lesson.videoUrl,
      templateUrl: lesson.templateUrl, exercise: lesson.exercise, checklist: lesson.checklist, durationMin: lesson.durationMin,
      moduleTitle: lesson.module.title, track: lesson.module.track, courseSlug: lesson.course.slug,
    },
    enrolled,
    progress: progress ? { completedAt: progress.completedAt, checklistState: progress.checklistState } : null,
    prev: idx > 0 ? ordered[idx - 1] : null,
    next: idx >= 0 && idx < ordered.length - 1 ? ordered[idx + 1] : null,
  }
}

export const progressSchema = z.object({
  completed: z.boolean().optional(),
  checklistState: z.record(z.string().max(10), z.boolean()).optional(),
})

export async function setLessonProgress(userId: string, lessonId: string, input: unknown) {
  const data = progressSchema.parse(input)
  const { lesson } = await getLessonForUser(userId, lessonId)
  const full = await prisma.lesson.findUniqueOrThrow({ where: { id: lesson.id } })
  if (!(await isEnrolled(userId, full.courseId))) throw new AppError("FORBIDDEN", "لازم تكون مشترك عشان نحفظ تقدمك")
  const update: Prisma.LessonProgressUpdateInput = {}
  if (data.completed !== undefined) update.completedAt = data.completed ? new Date() : null
  if (data.checklistState) update.checklistState = data.checklistState
  return prisma.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: { userId, lessonId, courseId: full.courseId, completedAt: data.completed ? new Date() : null, checklistState: data.checklistState },
    update,
  })
}

/** Admin-granted access (support cases). Grants NO credits by default. */
export async function adminGrantEnrollment(actor: { id: string; role: string }, userId: string, courseId: string, reason: string) {
  if (!reason.trim()) throw new AppError("VALIDATION_FAILED", "السبب مطلوب")
  const existing = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId, courseId } } })
  const e = existing
    ? await prisma.courseEnrollment.update({ where: { id: existing.id }, data: { status: "ACTIVE" } })
    : await prisma.courseEnrollment.create({ data: { userId, courseId, source: "ADMIN_GRANT" } })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "CourseEnrollment", entityId: e.id, action: "ENROLLMENT_GRANTED", meta: { userId, courseId, reason } })
  return e
}

export async function adminRevokeEnrollment(actor: { id: string; role: string }, userId: string, courseId: string, reason: string) {
  const e = await prisma.courseEnrollment.update({ where: { userId_courseId: { userId, courseId } }, data: { status: "REVOKED" } })
  await writeAudit({ actorId: actor.id, actorRole: actor.role, entity: "CourseEnrollment", entityId: e.id, action: "ENROLLMENT_REVOKED", meta: { userId, courseId, reason } })
  return e
}
