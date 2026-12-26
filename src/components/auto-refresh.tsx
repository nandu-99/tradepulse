"use client";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { useRouter } from "next/navigation";
export function AutoRefresh({ observed }: { observed: number }) {
  const router = useRouter();
  const [paused, setPaused] = useState(false);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (paused) return;
    const refresh = () => {
      if (!document.hidden) router.refresh();
    };
    const timer = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, paused]);
  useEffect(() => {
    const check = () => setStale(Date.now() - observed > 45000);
    const timer = setInterval(check, 5000);
    check();
    return () => clearInterval(timer);
  }, [observed]);
  return (
    <>
      {paused ? (
        <p role="status">Updates paused</p>
      ) : (
        stale && (
          <p className="amber" role="status">
            Shared replay data is over 45 seconds old. Check your connection.
          </p>
        )
      )}
      <Button
        variant="outline"
        onClick={() => {
          if (paused) router.refresh();
          setPaused(!paused);
        }}
      >
        {paused ? "Resume updates" : "Pause updates"}
      </Button>
    </>
  );
}
