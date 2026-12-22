'use client'

import * as React from 'react'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-60 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors duration-[var(--dur-1)] aria-invalid:border-destructive whitespace-nowrap",
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        outline:
          'border border-border-strong bg-card shadow-xs hover:bg-canvas data-[state=on]:border-primary/30',
        /** Filter chip: never wraps; the row scrolls (`flex gap-2 overflow-x-auto snap-x [scrollbar-width:none]`). */
        chip: 'rounded-full border border-border-strong bg-card text-foreground hover:bg-canvas hover:text-foreground data-[state=on]:border-primary/30 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground snap-start',
      },
      size: {
        default: 'h-11 px-3 min-w-11 md:h-10 md:min-w-10',
        sm: 'h-11 px-3.5 min-w-11 md:h-9 md:min-w-9',
        lg: 'h-12 px-4 min-w-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
