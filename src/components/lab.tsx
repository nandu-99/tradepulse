"use client";
import { useEffect, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Progress } from "./ui/progress";
import { Play, Pause, RotateCcw } from "lucide-react";
import Link from "next/link";
import { signalValue } from "@/lib/incidents";
import { clock } from "@/lib/session";
import { Button } from "./ui/button";
import { Title, Panel } from "./common";
import { Status } from "./common";
import { alerts, presets, type Preset, type LabPoint } from "@/lib/scenarios";
import { Trend } from "./chart";
type Scenarios = Partial<Record<Preset, LabPoint[]>> & {
  severe: LabPoint[];
  baseline: LabPoint[];
};
export function Lab({
  scenarios,
  initial = "severe",
}: {
  scenarios: Scenarios;
  initial?: Preset;
}) {
  const [preset, setPreset] = useState<Preset>(initial);
  return (
    <>
      <Title
        title="Simulation Lab"
        subtitle="Private to this tab · No Slack messages or emails are sent."
      />
      <ToggleGroup
        aria-label="Simulation scenario"
        type="single"
        spacing={1}
        size="sm"
        className="switch flex-wrap"
        value={preset}
        onValueChange={(value) => {
          if (value) setPreset(value as Preset);
        }}
      >
        {(Object.keys(presets) as Preset[])
          .filter((k) => scenarios[k])
          .map((k) => (
            <ToggleGroupItem key={k} value={k}>
              {presets[k][0]}
            </ToggleGroupItem>
          ))}
      </ToggleGroup>
      <Player key={preset} points={scenarios[preset]!} preset={preset} />
    </>
  );
}
const notes = {
  baseline: "Normal execution with no expected alerts.",
  severe:
    "LAT-01 delays first fills for four minutes. A critical alert supersedes the warning.",
  slow: "First fills slow for two minutes. Watch for a warning and recovery.",
  rejections:
    "12 of 150 submissions hit the risk limit in one minute. Rejected orders have no fills.",
  feed: "Quotes pause for 90 seconds. Valuation becomes stale when quote age exceeds 30 seconds.",
  duplicate:
    "One execution arrives twice. Its second receipt adds no fees or exposure.",
  mismatch:
    "At close, compare internal and exchange records for missing fills, price and quantity differences.",
  loss: "A ₹100 drop in the simulated RELIANCE midpoint hurts the open long position.",
  volume:
    "Submissions triple from 2.5 to 7.5 orders per second for three minutes.",
};
function Player({ points, preset }: { points: LabPoint[]; preset: Preset }) {
  const [title, label, unit, limit, wait, email] = presets[preset];
  const format = (v: number | null) => signalValue(preset, v);
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false);
  const last = points.length - 1,
    complete = index === last;
  useEffect(() => {
    if (!playing || complete) return;
    const timer = setInterval(
      () => setIndex((i) => Math.min(last, i + 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [playing, complete, last]);
  const shown = points.slice(0, index + 1),
    point = points[index];
  const events = alerts(preset, shown);
  const value = point.signal === undefined ? point.p99 : point.signal;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <Panel>
        <div className="row">
          <h2>{title}</h2>
          <span>{clock(point.t)} IST</span>
        </div>
        <p>{notes[preset]}</p>
        <div className="row">
          <div>
            <p>{label}</p>
            <strong className="text-2xl">{format(value)}</strong>
          </div>
          <p>
            {preset === "feed" && value !== null && value > limit
              ? "Stale valuation · "
              : ""}
            {point.samples} first fills · {point.rate.toFixed(2)} orders/s
          </p>
        </div>
        <Trend
          points={shown.map((p) => ({
            ...p,
            p99: p.signal === undefined ? p.p99 : p.signal,
          }))}
          metric={{ label, unit, limit }}
        />
        <div id="replay-controls" className="space-y-3">
          <Progress
            aria-label="Replay progress"
            className="h-2 w-full"
            max={last}
            value={index}
          />
          <div className="row">
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  if (complete) setIndex(0);
                  setPlaying(complete || !playing);
                }}
              >
                {playing && !complete ? (
                  <>
                    <Pause />
                    Pause
                  </>
                ) : (
                  <>
                    <Play />
                    {complete ? "Replay" : index ? "Resume" : "Start"}
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIndex(0);
                  setPlaying(false);
                }}
              >
                <RotateCcw />
                Reset
              </Button>
            </div>
            <p>
              10x speed ·{" "}
              {complete
                ? "Complete"
                : playing
                  ? "Running"
                  : index
                    ? "Paused"
                    : "Ready"}
            </p>
          </div>
        </div>
      </Panel>
      <Panel>
        <h2>Simulated notifications</h2>
        <p>
          Checked every 30 seconds · {label}{" "}
          {preset === "loss" ? "below" : "above"} {format(limit)}
          {wait ? " for one minute" : ""}
          {unit === "ms"
            ? " · Minimum 30 first fills"
            : preset === "rejections"
              ? " · Minimum 100 submissions"
              : ""}
          .
        </p>
        <div aria-live="polite" className="divide-y">
          {!events.length && <p>No simulated alerts yet.</p>}
          {events.map((e) => (
            <div className="space-y-2 py-3" key={e.t}>
              <div className="row">
                <Status value={e.state} />
                <strong>{format(e.value)}</strong>
              </div>
              <p>
                {clock(e.t)} IST ·{" "}
                {e.state === "Pending"
                  ? "Checking duration"
                  : email
                    ? "Slack and email"
                    : "Slack"}
              </p>
            </div>
          ))}
        </div>
        {preset === "severe" && (
          <Link className="link" href="/incidents?incident=LAT-01">
            Review full incident
          </Link>
        )}
        <Link
          className="link mt-auto"
          href={
            preset === "mismatch" || preset === "duplicate"
              ? "/reconciliation?session=" + preset
              : "/reports?session=" + (preset === "severe" ? "SIM-01" : preset)
          }
        >
          Review{" "}
          {preset === "mismatch" || preset === "duplicate"
            ? "execution records"
            : "session report"}
        </Link>
      </Panel>
    </div>
  );
}
