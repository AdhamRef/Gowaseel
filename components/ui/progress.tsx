'use client'

import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'

import { cn } from '@/lib/utils'

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      className={cn(
        'relative h-2 w-full overflow-hidden rounded-full bg-muted',
        className,
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className="h-full w-full flex-1 origin-right bg-primary transition-transform duration-[var(--dur-5)] ease-[var(--ease-out)] motion-reduce:transition-none"
        style={{ transform: `scaleX(${Math.max(0, Math.min(100, value || 0)) / 100})` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
