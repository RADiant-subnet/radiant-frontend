import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { monoLinkClassName } from "@/components/ui/mono-link";

export default function SubmissionNotFound() {
  return (
    <EmptyState
      tone="rust"
      title="Submission not found"
      message="This solution SHA-256 has not been ingested on chain for this campaign."
    >
      <Link href="/dashboard" className={monoLinkClassName({ tone: "accent" })}>
        Back to dashboard
      </Link>
    </EmptyState>
  );
}
