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

/** Branded RTL email layout (inline styles for email clients). Inputs are escaped. */
export function brandedEmail({ title, body, ctaUrl, ctaLabel }: { title: string; body: string; ctaUrl?: string; ctaLabel?: string }) {
  const appUrl = (process.env.APP_URL || process.env.NEXTAUTH_URL || "").replace(/\/$/, "")
  const cta = ctaUrl
    ? `<p style="margin:24px 0"><a href="${escapeHtml(ctaUrl)}" style="background:linear-gradient(to right,#EA2264,#F78D60);background-color:#EA2264;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:bold;display:inline-block">${escapeHtml(ctaLabel ?? "افتح جو واصل")}</a></p>`
    : ""
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#f4f5fb;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3e5f1">
<tr><td style="background:linear-gradient(to left,#0D1164,#640D5F);background-color:#0D1164;padding:20px 24px;color:#ffffff;font-size:20px;font-weight:bold">
${appUrl ? `<img src="${appUrl}/GWLogo.png" width="32" height="32" alt="" style="vertical-align:middle;margin-left:8px;background:#fff;border-radius:6px">` : ""}جو واصل</td></tr>
<tr><td style="padding:24px;color:#1b1d3a;font-size:15px;line-height:1.8;text-align:right">
<h1 style="margin:0 0 12px;color:#0D1164;font-size:20px">${escapeHtml(title)}</h1>
<p style="margin:0">${escapeHtml(body)}</p>${cta}
</td></tr>
<tr><td style="padding:16px 24px;color:#6b6f86;font-size:12px;border-top:1px solid #e3e5f1;text-align:right">الإيميل ده اتبعت تلقائيًا من جو واصل بخصوص حسابك.</td></tr>
</table></td></tr></table></body></html>`
}
