import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        // Primary: blue (--cta) with white text — the one obvious action on a screen.
        default: 'bg-cta text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-cta-hover active:bg-[#24439A]',
        destructive: 'bg-destructive text-white hover:bg-destructive/90',
        outline: 'border border-input bg-card text-foreground shadow-xs hover:bg-white/[0.05] hover:border-[#3A4E80]',
        // Soft: tinted, borderless — toolbar actions.
        soft: 'bg-white/[0.06] text-foreground hover:bg-white/10',
        navy: 'bg-[#1A2B57] text-white hover:bg-[#22366B] active:bg-[#162447]',
        // Accent: mint — same as the primary action, kept for older call sites.
        accent: 'bg-mint text-mint-foreground font-semibold hover:bg-mint-hover',
        secondary: 'bg-secondary text-foreground hover:bg-[#1E2C56]',
        ghost: 'text-muted-foreground hover:bg-white/[0.06] hover:text-foreground',
        link: 'h-auto px-0 text-link-ink underline underline-offset-4 decoration-link/40 hover:decoration-link-ink',
      },
      size: {
        default: 'h-8 px-3 has-[>svg]:px-2.5',
        sm: 'h-7 gap-1 px-2.5 text-[0.8125rem] has-[>svg]:px-2',
        lg: 'h-9 px-4 has-[>svg]:px-3.5',
        xl: 'h-10 px-5 text-[0.9375rem] has-[>svg]:px-4',
        icon: 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'button'

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
