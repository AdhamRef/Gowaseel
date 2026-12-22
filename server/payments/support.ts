import { getConfig } from "../config/adminConfig"
import { buyerProofMessage, waMeLink } from "@/lib/whatsapp"

/**
 * Phase 1 — what the buyer needs next to the pay button and on the waiting
 * screen. Every value comes from admin settings and is null when not set:
 * the UI hides what is null instead of showing a guess.
 */
export interface BuyerSupportInfo {
  /** Name shown in Vodafone Cash for the receiving wallet (null = not configured / card order). */
  receiverName: string | null
  /** Receiving wallet number (masked once the order is settled; null = not configured / card order). */
  wallet: string | null
  supportHours: string | null
  /** Committed review time in minutes; null = make no time promise. */
  reviewWindowMinutes: number | null
  /** Business WhatsApp (display form), null = WhatsApp buttons hidden. */
  whatsappNumber: string | null
  /** wa.me link prefilled with the order number and amount (null without an order or without a number). */
  whatsappLink: string | null
}

/** `order` = a Vodafone Cash order (prefilled WhatsApp text), "gateway" = a card order (no wallet details), omitted = before any order. */
export async function buyerSupportInfo(order?: { reference: string; amountMinor: number; recipientName?: string | null; wallet?: string | null } | "gateway" | null): Promise<BuyerSupportInfo> {
  if (order === "gateway") {
    const s = await buyerSupportInfo(null)
    return { ...s, receiverName: null, wallet: null }
  }
  const [support, vc] = await Promise.all([getConfig("support"), getConfig("payments.vodafoneCash")])
  const number = support.businessWhatsapp.trim() || null
  const receiver = order ? order.recipientName ?? null : vc.enabled ? vc.recipientName || null : null
  const wallet = order ? order.wallet ?? null : vc.enabled ? vc.destinationNumber || null : null
  return {
    receiverName: receiver && receiver !== "PAYMOB" ? receiver : null,
    wallet: wallet && wallet !== "PAYMOB" ? wallet : null,
    supportHours: support.supportHoursAr.trim() || null,
    reviewWindowMinutes: support.reviewWindowMinutes,
    whatsappNumber: number,
    whatsappLink: number && order ? waMeLink(number, buyerProofMessage(order)) : number ? waMeLink(number) : null,
  }
}
