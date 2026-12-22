import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

/*
 * Card recipes (design-system-b §5.3). Padding lives on the slots
 * (header/content/footer `px-5 sm:px-6`, card `py-5 sm:py-6`), so the default
 * shadcn composition keeps working. Inner tiles use `rounded-lg` (concentric).
 *
 *   default      everything
 *   flat         nested, dense admin
 *   muted        info blocks, empty previews
 *   interactive  clickable cards (hover depth on pointer devices only)
 *   raised       recommended receipt, selected plan (2px primary ring + security stripe)
 *   receipt      pricing, payment summary, plan reveal (perforated top edge)
 *   statement    hero demo, plan-reveal samples, campaign lists (rows `divide-y`)
 *   ink          balance card, final CTA (the one navy surface)
 */
const cardVariants = cva('flex flex-col gap-4 py-5 text-card-foreground sm:py-6', {
  variants: {
    variant: {
      default: 'rounded-xl border bg-card shadow-card',
      flat: 'rounded-xl border bg-card',
      muted: 'rounded-xl bg-muted',
      interactive:
        'rounded-xl border bg-card shadow-card transition-[box-shadow,border-color] duration-[var(--dur-2)] ease-[var(--ease-out)] [@media(hover:hover)]:hover:border-border-strong [@media(hover:hover)]:hover:shadow-lg focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring',
      raised: 'rounded-xl bg-card shadow-raised security-stripe',
      receipt: 'perforated rounded-xl bg-card shadow-card',
      statement: 'gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-card sm:py-0',
      ink: 'surface-ink relative overflow-hidden rounded-2xl shadow-xl',
    },
  },
  defaultVariants: { variant: 'default' },
})

function Card({ className, variant, ...props }: React.ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" data-variant={variant ?? 'default'} className={cn(cardVariants({ variant }), className)} {...props} />
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1 px-5 has-data-[slot=card-action]:grid-cols-[1fr_auto] sm:px-6 [.border-b]:pb-4',
        className,
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-title" className={cn('text-h3 font-semibold text-foreground', className)} {...props} />
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-description" className={cn('text-meta text-muted-foreground', className)} {...props} />
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-5 sm:px-6', className)} {...props} />
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-footer" className={cn('flex items-center px-5 sm:px-6 [.border-t]:pt-4', className)} {...props} />
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent, cardVariants }
