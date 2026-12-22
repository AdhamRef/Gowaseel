import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/*
 * Status chip (design-system-b §5.4, recipes §2.3). 28px tall: NOT a touch
 * target (a clickable chip uses h-11, see the filter chips in tabs).
 */
const badgeVariants = cva(
  'inline-flex h-7 w-fit shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-2.5 text-xs font-semibold [&>svg]:pointer-events-none [&>svg]:size-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
  {
    variants: {
      tone: {
        neutral: 'bg-muted text-muted-foreground ring-1 ring-inset ring-border',
        info: 'bg-info-soft text-info-ink ring-1 ring-inset ring-primary/15',
        success: 'bg-success-soft text-success-ink ring-1 ring-inset ring-success/20',
        warning: 'bg-warning-soft text-warning-ink ring-1 ring-inset ring-warning/25',
        danger: 'bg-destructive-soft text-destructive-ink ring-1 ring-inset ring-destructive/20',
        live: 'bg-teal-soft text-teal-ink ring-1 ring-inset ring-teal/25',
        solid: 'bg-primary text-primary-foreground',
        outline: 'border border-border-strong bg-card text-foreground',
        // Masked/locked chip for plan-reveal samples.
        locked: 'bg-muted text-muted-foreground ring-1 ring-inset ring-border [&>svg]:text-subtle-foreground',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>

function Badge({
  className,
  tone,
  dot = false,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & {
    /** Small dot in the current colour before the label. */
    dot?: boolean
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'span'
  const resolved: BadgeTone = tone ?? 'neutral'
  return (
    <Comp data-slot="badge" data-tone={resolved} className={cn(badgeVariants({ tone: resolved }), className)} {...props}>
      {dot && !asChild ? <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" /> : null}
      {children}
    </Comp>
  )
}

export { Badge, badgeVariants }
