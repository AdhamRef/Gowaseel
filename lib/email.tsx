import nodemailer from "nodemailer"

/**
 * Transactional email (optional). Used best-effort by server/notify.ts;
 * in-app notifications always work even when SMTP isn't configured.
 */

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_SERVER_HOST || "smtp.gmail.com",
  port: Number.parseInt(process.env.EMAIL_SERVER_PORT || "587"),
  secure: false,
  auth: {
    user: process.env.EMAIL_SERVER_USER || "",
    pass: process.env.EMAIL_SERVER_PASSWORD || "",
  },
})

export interface EmailTemplate {
  to: string
  subject: string
  html: string
  text?: string
}

export async function sendEmail({ to, subject, html, text }: EmailTemplate): Promise<boolean> {
  if (!process.env.EMAIL_SERVER_USER || !process.env.EMAIL_SERVER_PASSWORD) return false
  try {
    await transporter.sendMail({ from: process.env.EMAIL_FROM || process.env.EMAIL_SERVER_USER, to, subject, html, text })
    return true
  } catch (error) {
    console.error("Email send failed:", error instanceof Error ? error.message : "unknown error")
    return false
  }
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

export type EmailTone = "info" | "success" | "warning"

export interface BrandedEmail {
  title: string
  body: string
  ctaUrl?: string
  ctaLabel?: string
  /** Small status chip over the title, e.g. «الدفع اتأكد». */
  status?: string
  tone?: EmailTone
  /** Order facts shown as a small receipt: [label, value]. Empty values are left out. */
  facts?: [label: string, value: string | number | null | undefined][]
  /** What to do next, numbered. */
  steps?: readonly string[]
  /** WhatsApp link for customer emails; left out of emails to the team. */
  helpUrl?: string | null
}

const CHIP: Record<EmailTone, { bg: string; ink: string }> = {
  info: { bg: "#E6EDFF", ink: "#123A9E" },
  success: { bg: "#DDF5E8", ink: "#0B6139" },
  warning: { bg: "#FFEFD0", ink: "#7A4300" },
}
const FONT = "font-family:'Noto Kufi Arabic','Segoe UI',Tahoma,Arial,sans-serif"

export const emailFacts = (facts: BrandedEmail["facts"]) =>
  (facts ?? []).flatMap(([label, value]) => (value === null || value === undefined || value === "" ? [] : [[label, String(value)] as const]))

/**
 * Branded RTL email: blue panel with the news, then the order facts, the next
 * steps and one button. Tables and inline styles because email clients drop
 * the rest; the gradient falls back to flat blue. Inputs are escaped.
 */
export function brandedEmail({ title, body, ctaUrl, ctaLabel, status, tone = "info", facts, steps, helpUrl }: BrandedEmail) {
  const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
  const t = (s: string) => escapeHtml(s)
  const rows = emailFacts(facts)
  const chip = status
    ? `<p style="margin:0 0 12px"><span style="display:inline-block;background-color:${CHIP[tone].bg};color:${CHIP[tone].ink};font-size:13px;font-weight:bold;line-height:1.5;padding:4px 12px;border-radius:999px">${t(status)}</span></p>`
    : ""
  const receipt = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background-color:#F4F7FD;border-radius:14px">${rows
        .map(
          ([label, value], i) =>
            `<tr><td align="right" style="${FONT};padding:12px 18px;color:#56627C;font-size:14px;line-height:1.6;${i ? "border-top:1px solid #DFE6F3" : ""}">${t(label)}</td><td align="left" style="${FONT};padding:12px 18px;color:#0A1B3D;font-size:15px;line-height:1.6;font-weight:bold;${i ? "border-top:1px solid #DFE6F3" : ""}"><bdi>${t(value)}</bdi></td></tr>`,
        )
        .join("")}</table>`
    : ""
  const list = steps?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px">${steps
        .map(
          (s, i) =>
            `<tr><td valign="top" style="padding:0 0 12px 12px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="28" height="28" bgcolor="#E6EDFF" style="${FONT};width:28px;height:28px;border-radius:14px;color:#1748C4;font-size:14px;font-weight:bold;line-height:28px">${i + 1}</td></tr></table></td><td align="right" style="${FONT};padding:0 0 12px;color:#0A1B3D;font-size:15px;line-height:28px">${t(s)}</td></tr>`,
        )
        .join("")}</table>`
    : ""
  const cta = ctaUrl
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:${list ? 12 : 28}px"><tr><td align="center" bgcolor="#1748C4" style="border-radius:12px"><a href="${t(ctaUrl)}" style="${FONT};display:block;padding:15px 24px;color:#ffffff;font-size:16px;line-height:1.5;font-weight:bold;text-decoration:none;border-radius:12px">${t(ctaLabel ?? "افتح جوميكسو")}</a></td></tr></table>`
    : ""
  const help = helpUrl ? `محتاج مساعدة؟ <a href="${t(helpUrl)}" style="color:#1748C4;font-weight:bold;text-decoration:underline">كلّمنا على واتساب</a><br>` : ""
  const logo = appUrl
    ? `<td style="padding-left:10px"><img src="${t(appUrl)}/GWLogo.png" width="28" height="28" alt="" style="display:block;border:0;background-color:#ffffff;border-radius:8px;padding:4px"></td>`
    : ""
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${t(title)}</title></head>
<body dir="rtl" style="margin:0;padding:0;background-color:#EEF3FB">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#EEF3FB;font-size:1px;line-height:1px">${t(body)}</div>
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EEF3FB"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" dir="rtl" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #DFE6F3">
<tr><td align="right" bgcolor="#1748C4" style="${FONT};background-color:#1748C4;background-image:linear-gradient(135deg,#2A62E0 0%,#1748C4 45%,#0A1B3D 100%);padding:24px 28px 30px">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:28px"><tr>${logo}<td style="${FONT};color:#ffffff;font-size:18px;font-weight:bold">جوميكسو</td></tr></table>
${chip}<h1 style="${FONT};margin:0;color:#ffffff;font-size:25px;line-height:1.5;font-weight:bold">${t(title).replace(/[A-Z]+-[A-Z0-9]+/g, '<span style="white-space:nowrap">$&</span>')}</h1></td></tr>
<tr><td align="right" style="${FONT};padding:28px;color:#26334F;font-size:16px;line-height:1.9">
<p style="margin:0">${t(body).replace(/\n/g, "<br>")}</p>${receipt}${list}${cta}
</td></tr>
<tr><td align="right" style="${FONT};padding:18px 28px 22px;color:#56627C;font-size:13px;line-height:1.9;border-top:1px solid #DFE6F3">${help}الإيميل ده اتبعت تلقائيًا من جوميكسو.</td></tr>
</table></td></tr></table></body></html>`
}
