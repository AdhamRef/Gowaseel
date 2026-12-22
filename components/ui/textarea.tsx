import * as React from 'react'

import { cn } from '@/lib/utils'
import { FIELD_AREA, FIELD_BASE, type FieldSize } from './field'

/** Multi-line input in the shared field look (components/ui/field.ts). */
function Textarea({ className, fieldSize = 'md', ...props }: React.ComponentProps<'textarea'> & { fieldSize?: FieldSize }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(FIELD_BASE, FIELD_AREA[fieldSize], 'flex field-sizing-content min-h-20', className)}
      {...props}
    />
  )
}

export { Textarea }
