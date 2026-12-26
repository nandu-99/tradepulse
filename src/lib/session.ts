export const second = 1_000_000;
export const end = 3600 * second;
export type Order = {
  id: string;
  symbol: string;
  strategy: string;
  side: string;
  qty: number;
  filled: number;
  status: string;
  reason: string | null;
  at: number;
  ack: number | null;
  delay: number | null;
  done: number | null;
  price: number | null;
  limit: number;
};
export type Point = {
  t: number;
  p99: number | null;
  rate: number;
  samples: number;
};
export const amount = (n: number) =>
  n.toLocaleString("en-IN", { style: "currency", currency: "INR" });
export const ms = (us: number | null) =>
  us === null ? "N/A" : (us / 1000).toFixed(2) + " ms";
export function clock(us: number, precise = false) {
  const time = new Date(36000000 + Math.floor(us / 1000))
    .toISOString()
    .slice(11, 19);
  return precise ? time + "." + String(us % second).padStart(6, "0") : time;
}
export function affected(row: Order) {
  if (row.delay === null || row.delay <= 40000) return false;
  const first = row.at + row.delay;
  return first >= 1920 * second && first < 2160 * second;
}
// Match PostgreSQL percentile_cont on (tick - 60s, tick].
export type MonitoringPoint = Point & {
  p50: number | null;
  p95: number | null;
};
function percentile(values: number[], fraction: number) {
  if (!values.length) return null;
  const i = fraction * (values.length - 1),
    lo = Math.floor(i);
  return (values[lo] + (values[Math.ceil(i)] - values[lo]) * (i - lo)) / 1000;
}
export function series(orders: Order[], cut: number) {
  const fills = orders
    .flatMap((o) =>
      o.delay == null ? [] : [{ at: o.at + o.delay, delay: o.delay }],
    )
    .sort((a, b) => a.at - b.at);
  const points: MonitoringPoint[] = [];
  let left = 0,
    right = 0,
    start = 0,
    stop = 0;
  for (let t = 10 * second; t <= cut; t += 10 * second) {
    const lower = t - 60 * second;
    while (orders[left]?.at <= lower) left++;
    while (orders[right]?.at <= t) right++;
    while (fills[start]?.at <= lower) start++;
    while (fills[stop]?.at <= t) stop++;
    const values = fills
      .slice(start, stop)
      .map((f) => f.delay)
      .sort((a, b) => a - b);
    points.push({
      t,
      p50: percentile(values, 0.5),
      p95: percentile(values, 0.95),
      p99: percentile(values, 0.99),
      samples: values.length,
      rate: (right - left) / Math.min(60, t / second),
    });
  }
  return points;
}
export function transitions(points: Point[]) {
  let since: number | undefined,
    firing = false;
  const events: { state: string; t: number; value: number }[] = [];
  for (const { t, p99, samples } of points) {
    if (t % (30 * second) || samples < 30 || p99 === null) continue;
    if (p99 > 40) {
      if (since === undefined) {
        since = t;
        events.push({ state: "Pending", t, value: p99 });
      } else if (!firing && t - since >= 60 * second) {
        firing = true;
        events.push({ state: "Firing", t, value: p99 });
      }
    } else if (since !== undefined) {
      events.push({ state: firing ? "Resolved" : "Normal", t, value: p99 });
      since = undefined;
      firing = false;
    }
  }
  return events;
}
