"use client"

import { CONSENT } from "@/content/copy/consent"
import { openConsentSettings } from "./analytics-root"

/** Footer link that reopens the cookie choices. */
export function ConsentSettingsButton() {
  return (
    <button type="button" onClick={openConsentSettings} className="inline-flex items-center underline-offset-2 max-md:min-h-11 hover:text-foreground hover:underline">
      {CONSENT.settingsLink}
    </button>
  )
}
