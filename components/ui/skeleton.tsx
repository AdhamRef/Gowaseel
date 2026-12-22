import { cn } from '@/lib/utils'

/**
 * Placeholder at the real size of what it replaces (no layout shift).
 * `delayed` shows it only after 150ms so fast loads don't flash.
 */
function Skeleton({ className, delayed = false, ...props }: React.ComponentProps<'div'> & { delayed?: boolean }) {
  return (
    <div
      data-slot="skeleton"
      className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', delayed && 'animate-in fade-in-0 fill-mode-backwards delay-150', className)}
      {...props}
    />
  )
}

export { Skeleton }
