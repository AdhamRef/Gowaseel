/**
 * Spreadsheet formula-injection guard (CSV/XLSX). Any cell starting with a
 * formula trigger is prefixed with a single quote so Excel/Sheets treat it
 * as text. Applied to every user/provider-derived value.
 */
const TRIGGERS = /^[=+\-@\t\r＝＋－＠]/

export function guardFormula(value: string): string {
  return TRIGGERS.test(value) ? `'${value}` : value
}

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ""
  const s = guardFormula(String(value).replace(/\r\n|\r/g, "\n"))
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))]
  // UTF-8 BOM so Excel renders Arabic correctly.
  return `﻿${lines.join("\r\n")}\r\n`
}
