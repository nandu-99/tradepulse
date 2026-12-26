import { clock, transitions, type Point } from "@/lib/session";
import { Status } from "./common";
export function Timeline({ points }: { points: Point[] }) {
  const events = transitions(points);
  return (
    <div aria-live="polite" className="divide-y">
      {!events.length && <p>No simulated alerts yet.</p>}
      {events.map((e) => (
        <div key={e.t} className="row py-3">
          <div>
            <Status value={e.state} />
            <span className="ml-3">{clock(e.t)} IST</span>
            <p className="mt-1">
              {e.state === "Pending"
                ? "Waiting for 60 seconds above threshold"
                : e.state === "Firing"
                  ? "Simulated Slack and email alert"
                  : e.state === "Resolved"
                    ? "Simulated Slack and email recovery"
                    : "Threshold cleared"}
            </p>
          </div>
          <strong>{e.value.toFixed(2)} ms</strong>
        </div>
      ))}
    </div>
  );
}
