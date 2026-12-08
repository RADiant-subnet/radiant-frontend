import { EmptyState } from "@/components/ui/empty-state";

export function SectionUnavailable({ message }: { message: string }) {
  return <EmptyState tone="rust" title="Unavailable" message={message} />;
}
