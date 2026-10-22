import { z } from "zod"
import { json, requireAdminUser, route } from "@/server/http"
import { prisma } from "@/server/db"
import { AppError } from "@/server/errors"
import { writeAudit } from "@/server/audit"
import { DEFAULT_COURSE_SLUG } from "@/server/course/service"

/** Full course tree for admins, including unpublished content. */
export const GET = route(async () => {
  await requireAdminUser()
  const course = await prisma.course.findUnique({
    where: { slug: DEFAULT_COURSE_SLUG },
    include: { modules: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } } },
  })
  const enrollments = course ? await prisma.courseEnrollment.count({ where: { courseId: course.id, status: "ACTIVE" } }) : 0
  return json({ course, enrollments })
})

const courseSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().max(300).nullable(),
  description: z.string().trim().max(5000).nullable(),
  priceMinor: z.number().int().min(100).max(10_000_000),
  includedCredits: z.number().int().min(0).max(10_000),
  published: z.boolean(),
  checkoutEnabled: z.boolean(),
  instructorName: z.string().trim().max(120).nullable(),
  instructorBio: z.string().trim().max(3000).nullable(),
}).partial()

const moduleSchema = z.object({ title: z.string().trim().min(2).max(140), description: z.string().trim().max(1000).nullable().optional(), track: z.enum(["COMMON", "EMPLOYMENT", "FREELANCE_BUSINESS"]), order: z.number().int().min(1).max(100), published: z.boolean() })

const lessonSchema = z.object({
  moduleId: z.string().regex(/^[a-f0-9]{24}$/),
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
  title: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(500).nullable().optional(),
  kind: z.enum(["TEXT", "VIDEO"]),
  body: z.string().max(100_000).nullable().optional(),
  videoUrl: z.string().url().refine((u) => u.startsWith("https://"), "https only").nullable().optional(),
  templateUrl: z.string().url().refine((u) => u.startsWith("https://"), "https only").nullable().optional(),
  exercise: z.string().max(5000).nullable().optional(),
  checklist: z.array(z.string().max(200)).max(30).optional(),
  durationMin: z.number().int().min(1).max(600).nullable().optional(),
  order: z.number().int().min(1).max(100),
  published: z.boolean(),
  isFreePreview: z.boolean().optional(),
})

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("UPDATE_COURSE"), data: courseSchema }),
  z.object({ action: z.literal("CREATE_MODULE"), data: moduleSchema }),
  z.object({ action: z.literal("UPDATE_MODULE"), id: z.string().regex(/^[a-f0-9]{24}$/), data: moduleSchema.partial() }),
  z.object({ action: z.literal("CREATE_LESSON"), data: lessonSchema }),
  z.object({ action: z.literal("UPDATE_LESSON"), id: z.string().regex(/^[a-f0-9]{24}$/), data: lessonSchema.partial() }),
])

export const POST = route(async (req) => {
  const admin = await requireAdminUser()
  const a = action.parse(await req.json().catch(() => ({})))
  const course = await prisma.course.findUnique({ where: { slug: DEFAULT_COURSE_SLUG } })
  if (!course) throw new AppError("NOT_FOUND", "الكورس غير موجود — شغّل npm run db:seed")
  let result: unknown
  if (a.action === "UPDATE_COURSE") result = await prisma.course.update({ where: { id: course.id }, data: a.data })
  else if (a.action === "CREATE_MODULE") result = await prisma.courseModule.create({ data: { ...a.data, courseId: course.id } })
  else if (a.action === "UPDATE_MODULE") result = await prisma.courseModule.update({ where: { id: a.id }, data: a.data })
  else if (a.action === "CREATE_LESSON") result = await prisma.lesson.create({ data: { ...a.data, courseId: course.id, checklist: a.data.checklist ?? [] } })
  else result = await prisma.lesson.update({ where: { id: a.id }, data: a.data })
  await writeAudit({ actorId: admin.id, actorRole: admin.role, entity: "Course", entityId: course.id, action: `COURSE_${a.action}`, meta: { id: "id" in a ? a.id : null } })
  return json({ result })
})
