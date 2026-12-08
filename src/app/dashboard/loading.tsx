export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="h-24 animate-pulse rounded-2xl border border-border bg-surface/60" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
        <div className="h-28 animate-pulse rounded-2xl border border-border bg-surface/50" />
      </div>
      <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface/50" />
    </div>
  );
}
