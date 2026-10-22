'use client'

import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'

import { cn } from '@/lib/utils'

/**
 * Toggle switch. Direction-aware: the thumb slides toward the inline end
 * (left in RTL, right in LTR). "On" uses the Gowasel identity gradient.
 */
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer group/switch inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-[background-color,box-shadow] duration-200 outline-none',
        'data-[state=unchecked]:bg-[#d6d6d1] data-[state=unchecked]:hover:bg-[#cacac4]',
        'data-[state=checked]:bg-identity data-[state=checked]:shadow-[0_2px_8px_-2px_rgba(100,13,95,0.45)]',
        'focus-visible:ring-[3px] focus-visible:ring-gw-magenta/25 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block size-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] ring-0 transition-transform duration-200',
          'data-[state=unchecked]:translate-x-0 data-[state=checked]:translate-x-4 rtl:data-[state=checked]:-translate-x-4',
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
