import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/** Direction B type-scale tokens (`--text-*` in app/globals.css). */
export const TYPE_SCALE = ['display', 'h1', 'h2', 'h3', 'lead', 'body', 'meta', 'price', 'kpi'] as const

/**
 * Plain tailwind-merge reads custom sizes like `text-meta` or `text-h1` as text
 * COLOURS, so `cn("text-meta text-primary")` silently dropped one of them.
 * Registering the scale as font sizes keeps both.
 */
const twMerge = extendTailwindMerge({
  extend: { classGroups: { 'font-size': [{ text: [...TYPE_SCALE] }] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
