import { second, type Point } from "./session";
export const presets = {
  severe: ["Severe delay", "First-fill P99", "ms", 40, 60, true],
  baseline: ["Normal session", "First-fill P99", "ms", 10, 60, false],
  slow: ["Slow fills", "First-fill P99", "ms", 10, 60, false],
  rejections: ["Rejection spike", "Rejection rate", "%", 5, 0, true],
  feed: ["Feed interruption", "Quote age", "s", 30, 0, true],
  duplicate: [
    "Duplicate execution",
    "Repeated receipts",
    "copies",
    0,
    0,
    false,
  ],
  mismatch: [
    "Reconciliation mismatch",
    "Unmatched or inconsistent executions",
    "issues",
    0,
    0,
    true,
  ],
  loss: ["Loss threshold", "Net P&L", "INR", -50000, 0, true],
  volume: ["Volume spike", "Submission rate", "orders/s", 5, 60, false],
} as const;
export type Preset = keyof typeof presets;
export type LabPoint = Point & { signal?: number | null };
export function alerts(key: Preset, points: LabPoint[]) {
  const [, , , limit, wait] = presets[key];
  let start: number | undefined,
    active = false;
  const events: { t: number; state: string; value: number }[] = [];
  for (const p of points) {
    const value = p.signal === undefined ? p.p99 : p.signal;
    if (value === null || p.t % (30 * second)) continue;
    const breach = key === "loss" ? value < limit : value > limit;
    const valid =
      key === "rejections"
        ? p.rate * 60 >= 100
        : ["slow", "severe", "baseline"].includes(key)
          ? p.samples >= 30
          : true;
    if (valid && breach) {
      if (start === undefined) {
        start = p.t;
        if (wait) events.push({ t: p.t, state: "Pending", value });
      }
      if (!active && p.t - start >= wait * second) {
        events.push({ t: p.t, state: "Firing", value });
        active = true;
      }
    } else if (start !== undefined) {
      events.push({ t: p.t, state: active ? "Resolved" : "Normal", value });
      start = undefined;
      active = false;
    }
  }
  return events;
}
