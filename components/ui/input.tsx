import * as React from 'react'

import { cn } from '@/lib/utils'
import { FIELD_BASE, FIELD_SIZE, type FieldSize } from './field'

/** Text input in the shared field look (components/ui/field.ts). `fieldSize`: sm | md (default) | lg. */
function Input({ className, type, fieldSize = 'md', ...props }: React.ComponentProps<'input'> & { fieldSize?: FieldSize }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        FIELD_BASE,
        FIELD_SIZE[fieldSize],
        'flex py-1 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
