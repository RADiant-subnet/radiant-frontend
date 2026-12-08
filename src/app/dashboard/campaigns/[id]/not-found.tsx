import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { monoLinkClassName } from "@/components/ui/mono-link";

export default function CampaignNotFound() {
  return (
    <EmptyState
      tone="rust"
      title="Campaign not found"
      message="No RADiant campaign matches this identifier."
    >
      <Link href="/dashboard" className={monoLinkClassName({ tone: "accent" })}>
        Back to all campaigns
      </Link>
    </EmptyState>
  );
}
