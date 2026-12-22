'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'
import { useMediaQuery } from '@/components/ui/use-mobile'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'

/**
 * Dialog on ≥640px, bottom Drawer (vaul) below (design-system-b §5.6).
 * Same API for both; the body scrolls inside the drawer (max 90dvh).
 *
 *   <ResponsiveDialog open={open} onOpenChange={setOpen}>
 *     <ResponsiveDialogTrigger asChild><Button>…</Button></ResponsiveDialogTrigger>
 *     <ResponsiveDialogContent>
 *       <ResponsiveDialogHeader><ResponsiveDialogTitle/>…</ResponsiveDialogHeader>
 *       <ResponsiveDialogBody>…</ResponsiveDialogBody>
 *       <ResponsiveDialogFooter>…</ResponsiveDialogFooter>
 *     </ResponsiveDialogContent>
 *   </ResponsiveDialog>
 */
const MOBILE_QUERY = '(max-width: 639px)'
const ModeContext = React.createContext<'dialog' | 'drawer'>('dialog')

type RootProps = { open?: boolean; onOpenChange?: (open: boolean) => void; defaultOpen?: boolean; children?: React.ReactNode }

function ResponsiveDialog({ children, ...props }: RootProps) {
  const isMobile = useMediaQuery(MOBILE_QUERY)
  const mode = isMobile ? 'drawer' : 'dialog'
  const Root = isMobile ? Drawer : Dialog
  return (
    <ModeContext.Provider value={mode}>
      <Root {...props}>{children}</Root>
    </ModeContext.Provider>
  )
}

function ResponsiveDialogTrigger(props: React.ComponentProps<typeof DialogTrigger>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerTrigger {...props} /> : <DialogTrigger {...props} />
}

function ResponsiveDialogClose(props: React.ComponentProps<typeof DialogClose>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerClose {...props} /> : <DialogClose {...props} />
}

function ResponsiveDialogContent({ className, children, ...props }: React.ComponentProps<'div'>) {
  if (React.useContext(ModeContext) === 'drawer') {
    return (
      <DrawerContent className={className} {...props}>
        {children}
      </DrawerContent>
    )
  }
  return (
    <DialogContent className={className} {...props}>
      {children}
    </DialogContent>
  )
}

function ResponsiveDialogHeader(props: React.ComponentProps<'div'>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerHeader {...props} /> : <DialogHeader {...props} />
}

/** Scrollable body (drawer) / plain block (dialog). */
function ResponsiveDialogBody({ className, ...props }: React.ComponentProps<'div'>) {
  const drawer = React.useContext(ModeContext) === 'drawer'
  return <div data-slot="responsive-dialog-body" className={cn(drawer && 'min-h-0 flex-1 overflow-y-auto px-5 py-2', className)} {...props} />
}

function ResponsiveDialogFooter(props: React.ComponentProps<'div'>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerFooter {...props} /> : <DialogFooter {...props} />
}

function ResponsiveDialogTitle(props: React.ComponentProps<typeof DialogTitle>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerTitle {...props} /> : <DialogTitle {...props} />
}

function ResponsiveDialogDescription(props: React.ComponentProps<typeof DialogDescription>) {
  return React.useContext(ModeContext) === 'drawer' ? <DrawerDescription {...props} /> : <DialogDescription {...props} />
}

export {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
}
