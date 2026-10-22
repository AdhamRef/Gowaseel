import { CampaignBuilder } from "@/components/dashboard-app/campaign-builder"
import { parseCampaignPrefill } from "@/server/campaigns/prefill"

/** The single entry point for every new campaign (AI prospecting, data only, previews, opportunities). */
export default async function NewCampaignPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <CampaignBuilder initial={parseCampaignPrefill(await searchParams)} />
}
