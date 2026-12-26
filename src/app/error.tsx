"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="space-y-3 py-12 text-center">
      <h1>Session unavailable</h1>
      <p>We could not load the simulation data. Try reconnecting.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
