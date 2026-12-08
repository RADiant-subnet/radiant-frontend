export default function DashboardLoading() {
  return (
    <div className="space-y-8" aria-busy="true">
      <div className="h-10 w-64 animate-pulse bg-border/40" />
      <div className="h-28 animate-pulse border border-border bg-border/10" />
      <div className="h-72 animate-pulse border border-border bg-border/10" />
    </div>
  );
}
