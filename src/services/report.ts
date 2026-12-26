import { sql } from "drizzle-orm";
import { database } from "../db/client";
import data from "./reports.json";
import { presets } from "../lib/scenarios";
import { clock } from "../lib/session";
export const sessions = {
  "SIM-01": "Reference session",
  ...Object.fromEntries(Object.entries(presets).map(([k, v]) => [k, v[0]])),
} as Record<string, string>;
export type Session = keyof typeof data;
export function session(value: unknown): Session | null {
  if (value === undefined || value === null) return "SIM-01";
  return typeof value === "string" && Object.hasOwn(data, value)
    ? (value as Session)
    : null;
}
type Metrics = {
  submitted: number;
  filled: number;
  rejected: number;
  pending: number;
  partial: number;
  fill_rate: number;
  first_fill_us: number[];
  first_fill_samples: number;
  slippage_bps: number;
  valuation: {
    realized: number;
    unrealized: number;
    net: number;
    fees: number;
    drawdown: number;
    stale: boolean;
    incomplete: boolean;
  };
};
export async function report(id: Session) {
  const full = id === "SIM-01",
    cut = full ? 3600000000 : 360000000;
  const result = await database().execute(
    sql`select tradepulse.replay_metrics(${id},${cut}::bigint) as m, to_regprocedure('tradepulse.closing_details(text)') is not null as installed, to_regclass('tradepulse.discrepancy_reviews') is not null as reviews`,
  );
  const m = result.rows[0]?.m as Metrics;
  // Earlier installations only expose replay_metrics. Use the verified
  // SQL export of the immutable seed until closing_details is installed.
  const extra = result.rows[0]?.installed
      ? ((
          await database().execute(
            sql`select tradepulse.closing_details(${id}) as details`,
          )
        ).rows[0].details as (typeof data)[Session])
      : data[id],
    v = m?.valuation;
  if (!v || v.incomplete || v.stale || v.net !== extra.curve.at(-1)?.net)
    throw Error("Closing valuation unavailable or out of sync");
  const acknowledged =
    result.rows[0]?.reviews && extra.issues.length
      ? (
          await database().execute(
            sql`select venue,execution_id from tradepulse.discrepancy_reviews where session_id = ${id}`,
          )
        ).rows
      : [];
  const range = full ? "10:00 - 11:00" : "10:31 - 10:37";
  const valuationTime = full ? "24 Dec 2026 11:00" : "24 Dec 2026 10:37";
  const cancelled = m.submitted - m.filled - m.rejected - m.pending - m.partial;
  const gross = v.net + v.fees;
  const lossLimit = v.net < -50000 ? "Breached" : "Clear";
  const rows = [
    ["Simulation", id],
    ["Session (IST)", "24 Dec 2026 · " + range],
    ["Valuation (IST)", valuationTime],
    ["Submitted", m.submitted],
    ["Fully filled", m.filled],
    ["Rejected", m.rejected],
    ["Cancelled", cancelled],
    ["Pending", m.pending],
    ["Partial", m.partial],
    ["Executions", extra.executions],
    ["Fill rate (%)", m.fill_rate.toFixed(2)],
    ["Realized P&L (INR)", v.realized.toFixed(2)],
    ["Unrealized P&L (INR)", v.unrealized.toFixed(2)],
    ["Gross P&L (INR)", gross.toFixed(2)],
    ["Fees (INR)", v.fees.toFixed(2)],
    ["Net P&L (INR)", v.net.toFixed(2)],
    ["Maximum drawdown (INR)", v.drawdown.toFixed(2)],
    ["Slippage (bps)", m.slippage_bps.toFixed(3)],
    ["First-fill samples", m.first_fill_samples],
    ["First-fill P99 (ms)", (m.first_fill_us[2] / 1000).toFixed(3)],
    ["Slowest first fill (ms)", extra.peak / 1000],
    ["Matched executions", extra.matched],
    ["Open discrepancies", extra.issues.length],
    ["Loss limit", lossLimit],
    ...extra.issues.map((i) => [i.execution_id, i.flags.join(" + ")]),
  ];
  return {
    id,
    ...extra,
    acknowledged,
    m,
    v,
    rows,
    range,
    valuationTime,
    cancelled,
    gross,
    lossLimit,
  };
}
export type Report = Awaited<ReturnType<typeof report>>;
export function csv(r: Report, comparison = false) {
  const offset = r.id === "SIM-01" ? 0 : 1860000000;
  const rows = comparison
    ? [
        [
          "Simulation",
          "Venue",
          "Execution",
          "Flags",
          "Source",
          "Order",
          "Time IST",
          "Quantity",
          "Price INR",
          "Fee INR",
        ],
        ...r.issues.flatMap((i) =>
          [...(i.records ?? []), i.exchange].flatMap((row, n) =>
            row
              ? [
                  [
                    r.id,
                    i.venue,
                    i.execution_id,
                    i.flags.join(" + "),
                    n === (i.records?.length ?? 0) ? "Exchange" : "Internal",
                    row.order,
                    clock(row.at + offset, true),
                    row.qty,
                    row.price,
                    row.fee,
                  ],
                ]
              : [],
          ),
        ),
      ]
    : [["Metric", "Value"], ...r.rows];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
