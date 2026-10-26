import * as React from 'react'

import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex field-sizing-content min-h-20 w-full rounded-md border border-input bg-white px-3 py-2 text-sm transition-[border-color,box-shadow] outline-none placeholder:text-[#8592A6] hover:border-[#CBD5E1] focus-visible:border-focus/60 focus-visible:ring-[0.1875rem] focus-visible:ring-focus/15 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
