'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '@/lib/utils'

/*
 * Tabs (design-system-b §5.5).
 *   segmented (default): a secondary track with a white active thumb.
 *   underline: page sub-nav and admin; a 2px primary bar under the active tab.
 */
type TabsVariant = 'segmented' | 'underline'
const TabsVariantContext = React.createContext<TabsVariant>('segmented')

function Tabs({ className, dir = 'rtl', ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" dir={dir} className={cn('flex flex-col gap-3', className)} {...props} />
}

function TabsList({
  className,
  variant = 'segmented',
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & { variant?: TabsVariant }) {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(
          variant === 'segmented'
            ? 'inline-flex h-13 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-secondary p-1 text-muted-foreground [scrollbar-width:none] md:h-11'
            : 'flex w-full gap-6 overflow-x-auto border-b [scrollbar-width:none]',
          className,
        )}
        {...props}
      />
    </TabsVariantContext.Provider>
  )
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const variant = React.useContext(TabsVariantContext)
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap text-sm font-semibold text-muted-foreground transition-colors duration-[var(--dur-2)] hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        variant === 'segmented'
          ? 'h-full flex-1 rounded-md px-4 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm'
          : '-mb-px h-11 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground',
        className,
      )}
      {...props}
    />
  )
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn('flex-1 outline-none', className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
