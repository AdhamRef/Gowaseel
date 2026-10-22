import { z } from "zod"
import { prisma, isUniqueViolation } from "./db"
import { AppError } from "./errors"

export const listCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
})
export const listUpdateSchema = listCreateSchema.partial()
export const listItemsSchema = z.object({ resultIds: z.array(z.string().regex(/^[a-f0-9]{24}$/)).min(1).max(500) })

const MAX_LISTS = 100

export async function getOwnedList(userId: string, listId: string) {
  if (!/^[a-f0-9]{24}$/.test(listId)) throw new AppError("NOT_FOUND", "القائمة غير موجودة")
  const list = await prisma.savedList.findUnique({ where: { id: listId } })
  if (!list || list.userId !== userId) throw new AppError("NOT_FOUND", "القائمة غير موجودة")
  return list
}

export async function listLists(userId: string) {
  const lists = await prisma.savedList.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: MAX_LISTS, include: { _count: { select: { items: true } } } })
  return lists.map((l) => ({ id: l.id, name: l.name, description: l.description, itemCount: l._count.items, createdAt: l.createdAt, updatedAt: l.updatedAt }))
}

export async function createList(userId: string, input: unknown) {
  const data = listCreateSchema.parse(input)
  const count = await prisma.savedList.count({ where: { userId } })
  if (count >= MAX_LISTS) throw new AppError("RATE_LIMITED", "وصلت للحد الأقصى من القوائم")
  return prisma.savedList.create({ data: { userId, ...data } })
}

export async function updateList(userId: string, listId: string, input: unknown) {
  await getOwnedList(userId, listId)
  return prisma.savedList.update({ where: { id: listId }, data: listUpdateSchema.parse(input) })
}

export async function deleteList(userId: string, listId: string) {
  await getOwnedList(userId, listId)
  await prisma.savedListItem.deleteMany({ where: { listId } })
  await prisma.savedList.delete({ where: { id: listId } })
}

/** Add results the user owns. Foreign result ids are ignored (not leaked). */
export async function addListItems(userId: string, listId: string, input: unknown) {
  await getOwnedList(userId, listId)
  const { resultIds } = listItemsSchema.parse(input)
  const owned = await prisma.searchResult.findMany({ where: { id: { in: resultIds }, userId }, select: { id: true, businessId: true } })
  let added = 0
  for (const r of owned) {
    try {
      await prisma.savedListItem.create({ data: { listId, userId, businessId: r.businessId, searchResultId: r.id } })
      added++
    } catch (e) {
      if (!isUniqueViolation(e)) throw e
    }
  }
  await prisma.savedList.update({ where: { id: listId }, data: { updatedAt: new Date() } })
  return { added, ignored: resultIds.length - owned.length }
}

export async function removeListItems(userId: string, listId: string, input: unknown) {
  await getOwnedList(userId, listId)
  const { resultIds } = listItemsSchema.parse(input)
  const res = await prisma.savedListItem.deleteMany({ where: { listId, userId, searchResultId: { in: resultIds } } })
  return { removed: res.count }
}

export async function getListWithItems(userId: string, listId: string, page = 1, pageSize = 50) {
  const list = await getOwnedList(userId, listId)
  const [total, items] = await Promise.all([
    prisma.savedListItem.count({ where: { listId } }),
    prisma.savedListItem.findMany({ where: { listId, userId }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
  ])
  const results = await prisma.searchResult.findMany({ where: { id: { in: items.map((i) => i.searchResultId) }, userId }, include: { business: true } })
  return { list, total, page, pageSize, results }
}
