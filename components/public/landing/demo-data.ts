/**
 * ILLUSTRATIVE rows for the hero campaign sheet (landing v4). Deliberately
 * neutral: no business type, no seller, no real names (the name is a blurred
 * placeholder), masked phones, one governorate (a campaign targets one area).
 * Always rendered under an ExampleBadge. Row 1 is the client lifted out as a card;
 * its status swaps «جديد» → «اتواصلت» (the buyer's own action, never a promised reply).
 */
export type NeutralStatus = "INTERESTED" | "CONTACTED" | "SAVED" | "NEW"

export interface NeutralRow {
  id: string
  /** Avatar letter (decorative). */
  letter: string
  area: string
  phone: string
  /** Which contact details this record has (lit vs dim icons). */
  has: { phone: boolean; website: boolean; email: boolean; address: boolean }
  status: NeutralStatus
}

export const NEUTRAL_ROWS: NeutralRow[] = [
  { id: "n1", letter: "م", area: "مدينة نصر، القاهرة", phone: "010 •••• ••41", has: { phone: true, website: true, email: false, address: true }, status: "CONTACTED" },
  { id: "n2", letter: "ع", area: "المعادي، القاهرة", phone: "012 •••• ••08", has: { phone: true, website: false, email: true, address: true }, status: "SAVED" },
  { id: "n3", letter: "س", area: "مصر الجديدة، القاهرة", phone: "011 •••• ••73", has: { phone: true, website: true, email: true, address: false }, status: "NEW" },
  { id: "n4", letter: "ر", area: "التجمع الخامس، القاهرة", phone: "015 •••• ••27", has: { phone: true, website: false, email: false, address: true }, status: "INTERESTED" },
]

export const NEUTRAL_STATUS: Record<NeutralStatus, { label: string; cls: string }> = {
  INTERESTED: { label: "مهتم", cls: "bg-emerald-500/10 text-emerald-300" },
  CONTACTED: { label: "اتواصلت", cls: "bg-mk-tint text-mk-pink-ink" },
  SAVED: { label: "محفوظ", cls: "bg-mk-plum/10 text-mk-plum" },
  NEW: { label: "جديد", cls: "bg-muted text-muted-foreground" },
}
