"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/api/format";

export function LiveElapsed({
  since,
  initialMs,
  className = "",
}: {
  since: string;
  initialMs: number;
  className?: string;
}) {
  const [ms, setMs] = useState(initialMs);

  useEffect(() => {
    const start = new Date(since).getTime();
    if (Number.isNaN(start)) return;
    const tick = () => setMs(Math.max(0, Date.now() - start));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [since]);

  return (
    <span className={className} suppressHydrationWarning>
      {formatDuration(ms)}
    </span>
  );
}
