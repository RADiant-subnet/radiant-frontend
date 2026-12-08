"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export const SUBMISSION_POLL_INTERVAL_MS = 15_000;
export const ROUND_POLL_INTERVAL_MS = 10_000;

const SetLivePollEnabledContext = createContext<
  ((enabled: boolean) => void) | null
>(null);

export function LivePollHost({
  children,
  intervalMs = SUBMISSION_POLL_INTERVAL_MS,
}: {
  children: ReactNode;
  intervalMs?: number;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let id: number | undefined;
    const start = () => {
      if (document.hidden) return;
      id = window.setInterval(() => router.refresh(), intervalMs);
    };
    const onVisibility = () => {
      if (id !== undefined) {
        window.clearInterval(id);
        id = undefined;
      }
      if (!document.hidden) {
        router.refresh();
        start();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (id !== undefined) window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, intervalMs, router]);

  return (
    <SetLivePollEnabledContext.Provider value={setEnabled}>
      {children}
    </SetLivePollEnabledContext.Provider>
  );
}

export function LivePoll({ enabled }: { enabled: boolean }) {
  const setEnabled = useContext(SetLivePollEnabledContext);
  useEffect(() => {
    setEnabled?.(enabled);
  }, [enabled, setEnabled]);
  return null;
}
