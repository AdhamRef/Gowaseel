import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'

/*
 * Direction B «بنكي» button (.audit/reports/design-system-b.md §5.1).
 * ONE action colour (--primary). Tokens only, no hex. On a `surface-ink`
 * island the same `default` variant re-maps to the lighter navy-safe blue.
 *
 * Sizes: sm 40 (dense desktop; still 44 on phones/touch), default 44 (app),
 * lg 48 (public pages, /start, forms), xl 56 (hero, sticky bars, pay), icon 44.
 * Disabled stays readable (muted fill, 5.77:1). In funnels prefer enabled + validate on tap.
 */
const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold " +
    'transition-[background-color,border-color,color,box-shadow,transform] duration-[var(--dur-1)] ease-[var(--ease-out)] ' +
    'outline-none active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ' +
    'disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none disabled:border-transparent ' +
    "aria-busy:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.125rem] aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-[var(--shadow-primary)] hover:bg-primary-hover active:bg-primary-press',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-[color-mix(in_srgb,var(--secondary),var(--foreground)_6%)]',
        outline: 'border border-border-strong bg-card text-foreground shadow-xs hover:border-input hover:bg-canvas',
        ghost: 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-[color-mix(in_srgb,var(--destructive),black_12%)]',
        // Admin approve only.
        success: 'bg-success text-success-foreground hover:bg-[color-mix(in_srgb,var(--success),black_12%)]',
        link: 'text-primary underline underline-offset-4 decoration-primary/40 hover:decoration-primary',
      },
      size: {
        // 40 on desktop; lifted to 44 on phones and touch screens.
        sm: 'h-10 px-3.5 text-sm max-sm:min-h-11 pointer-coarse:min-h-11',
        default: 'h-11 px-4 text-sm max-sm:min-h-11 pointer-coarse:min-h-11',
        lg: 'h-12 px-5 text-base max-sm:min-h-11 pointer-coarse:min-h-11',
        xl: 'h-14 px-6 text-base sm:text-lg max-sm:min-h-11 pointer-coarse:min-h-11',
        icon: 'size-11 max-sm:min-h-11 max-sm:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11',
        'icon-sm': 'size-10 max-sm:min-h-11 max-sm:min-w-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11',
      },
      block: { true: 'w-full', false: '' },
    },
    compoundVariants: [
      // Inline text links keep their line height.
      { variant: 'link', className: 'h-auto px-0 max-sm:min-h-0 pointer-coarse:min-h-0 shadow-none' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /** Spinner in place of the leading icon, `aria-busy`, label kept («بنحفظ…»). */
    loading?: boolean
  }

function Button({ className, variant, size, block, asChild = false, loading = false, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  const cls = cn(buttonVariants({ variant, size, block }), loading && '[&>[data-spinner]+svg]:hidden', className)

  if (asChild) {
    return (
      <Comp data-slot="button" className={cls} aria-busy={loading || undefined} {...props}>
        {children}
      </Comp>
    )
  }
  return (
    <Comp data-slot="button" className={cls} aria-busy={loading || undefined} {...props}>
      {loading ? <Loader2 data-spinner aria-hidden className="animate-spin motion-reduce:animate-none" /> : null}
      {children}
    </Comp>
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
