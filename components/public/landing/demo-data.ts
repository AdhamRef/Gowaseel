/**
 * ILLUSTRATIVE lines for the hero statement and the landing mocks. Each line is
 * a generic business KIND (the visitor's picked type when there is one) plus an
 * already-masked name fragment: never an invented brand shown in full. Phones are
 * pre-masked strings. Always rendered under the «مثال توضيحي — مش بيانات حقيقية»
 * caption.
 */
export interface NeutralRow {
  id: string
  /** Generic kind shown when the visitor hasn't picked a type. */
  kind: string
  /** Masked name fragment after the kind («مطعم الن••••»). */
  mask: string
  phone: string
  channels: ("phone" | "whatsapp" | "website" | "maps")[]
}

export const NEUTRAL_ROWS: NeutralRow[] = [
  { id: "n1", kind: "كافيه", mask: "الن••••", phone: "010 •••• ••41", channels: ["phone", "whatsapp", "maps"] },
  { id: "n2", kind: "جيم", mask: "س••••", phone: "012 •••• ••08", channels: ["phone", "website", "maps"] },
  { id: "n3", kind: "مكتب محاسبة", mask: "م••••", phone: "011 •••• ••73", channels: ["phone", "maps"] },
  { id: "n4", kind: "عيادة أسنان", mask: "د. ه••••", phone: "015 •••• ••27", channels: ["phone", "whatsapp", "website", "maps"] },
  { id: "n5", kind: "سوبر ماركت", mask: "الف••••", phone: "010 •••• ••96", channels: ["phone", "maps"] },
]

/** Lead statuses as the buyer moves a client along (their own actions, never promised replies). */
export const NEUTRAL_STATUS = {
  NEW: { label: "جديد", tone: "info" },
  CONTACTED: { label: "اتواصلت", tone: "warning" },
  INTERESTED: { label: "مهتم", tone: "success" },
} as const
export type NeutralStatus = keyof typeof NEUTRAL_STATUS
