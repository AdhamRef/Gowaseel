import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-focus/40 focus-visible:ring-offset-1 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        // Primary: solid ink (black) — the one obvious action on a screen.
        default: 'bg-primary text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#2d2d30] active:bg-black',
        destructive: 'bg-destructive text-white hover:bg-destructive/90',
        outline: 'border border-input bg-white text-foreground shadow-xs hover:bg-muted hover:border-[#d3d3cf]',
        // Soft: tinted, borderless — toolbar actions.
        soft: 'bg-[#f1f1ef] text-foreground hover:bg-[#e8e8e5]',
        navy: 'bg-brand-navy text-white hover:bg-[#2d2d30] active:bg-[#000000]',
        // Accent: magenta — reserved for the one key action on marketing screens.
        accent: 'bg-brand-magenta text-white hover:bg-[#d41b57]',
        secondary: 'bg-secondary text-foreground hover:bg-[#ebebe8]',
        ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        link: 'h-auto px-0 text-foreground underline underline-offset-4 decoration-[#d3d3cf] hover:decoration-foreground',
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
