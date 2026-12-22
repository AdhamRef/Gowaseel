'use client'

import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { useMediaQuery } from '@/components/ui/use-mobile'

/**
 * Toasts (design-system-b §5.10). Light only (no next-themes). Bottom-center on
 * phones, bottom-left (the reading end in RTL) on desktop. 4s, errors 6s, max 3.
 */
const Toaster = ({ position, ...props }: ToasterProps) => {
  const phone = useMediaQuery('(max-width: 639px)')
  return (
    <Sonner
      theme="light"
      dir="rtl"
      containerAriaLabel="الإشعارات"
      position={position ?? (phone ? 'bottom-center' : 'bottom-left')}
      visibleToasts={3}
      duration={4000}
      className="toaster group"
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius-xl)',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'rounded-xl border bg-popover text-popover-foreground shadow-lg p-4 gap-3 font-sans',
          title: 'text-sm font-semibold',
          description: 'text-meta !text-muted-foreground',
          actionButton: '!bg-primary !text-primary-foreground !rounded-md !h-9 !px-3',
          cancelButton: '!bg-secondary !text-secondary-foreground !rounded-md !h-9 !px-3',
          success: '[&_[data-icon]]:text-success',
          error: '[&_[data-icon]]:text-destructive',
          warning: '[&_[data-icon]]:text-warning',
          info: '[&_[data-icon]]:text-primary',
        },
      }}
      {...props}
    />
  )
}

/** Errors stay a little longer (6s). */
export const TOAST_ERROR_MS = 6000

export { Toaster }
