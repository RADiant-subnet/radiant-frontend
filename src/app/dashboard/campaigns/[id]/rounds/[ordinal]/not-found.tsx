import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { monoLinkClassName } from "@/components/ui/mono-link";

export default function RoundNotFound() {
  return (
    <EmptyState
      tone="rust"
      title="Round not found"
      message="No evaluation round exists at this ordinal for this campaign."
    >
      <Link href="/dashboard" className={monoLinkClassName({ tone: "accent" })}>
        Back to dashboard
      </Link>
    </EmptyState>
  );
}
