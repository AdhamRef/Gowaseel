import { permanentRedirect } from "next/navigation"

/** The business story now lives on the homepage (conversion plan, Phase 2). */
export default function ForBusinessPage() {
  permanentRedirect("/")
}
