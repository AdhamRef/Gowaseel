import type { Metadata } from "next"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { PREVIEW } from "@/content/copy"
import { PreviewView } from "@/components/funnel/preview-view"

export const metadata: Metadata = {
  title: PREVIEW.headline,
  // Built from the visitor's own answers — nothing to index.
  robots: { index: false, follow: true },
}

export default async function StartPreviewPage() {
  const session = await getServerSession(authOptions)
  return <PreviewView signedIn={!!session?.user} />
}
