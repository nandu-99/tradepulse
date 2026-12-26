import lab from "./lab.json";
import { sql } from "drizzle-orm";
import { database } from "../db/client";
import { end, series, second, type Order } from "../lib/session";

async function snapshot(session: string, cut: number) {
  const result = await database()
    .execute(sql`select order_id id,symbol,strategy,side,qty,filled_qty::int filled,status,reason,
 submitted_us::float8 as "at",ack_us::float8 ack,first_fill_us::float8 delay,completion_us::float8 done,avg_price_paise::float8 price,limit_paise as "limit"
 from tradepulse.order_snapshot(${session},${cut}::bigint) order by submitted_us, order_id`);
  if (!result.rows.length && cut > 0) throw Error("Session unavailable");
  return result.rows as Order[];
}
// Only the immutable completed fixture is shared. Replay cutoffs are request specific.
let reference: Promise<Order[]> | undefined;
export function orders(cut = end) {
  if (cut !== end) return snapshot("SIM-01", cut);
  return (reference ??= snapshot("SIM-01", end).catch((error) => {
    reference = undefined;
    throw error;
  }));
}
export async function firstExecution(order: Order) {
  if (order.delay === null) return null;
  if (order.done === order.delay || order.done === null)
    return { qty: order.filled, price: order.price! };
  const result = await database().execute(
    sql`select filled_qty::int qty,avg_price_paise::float8 price from tradepulse.order_snapshot('SIM-01',${order.at + order.delay}::bigint) where order_id=${order.id}`,
  );
  return result.rows[0] as { qty: number; price: number };
}
export async function labSeries() {
  const ref = await orders();
  return {
    ...lab,
    severe: series(ref, end).filter(
      (p) => p.t >= 1860 * second && p.t <= 2220 * second,
    ),
  };
}

type Metrics = {
  cursor_us: number;
  submitted: number;
  filled: number;
  rejected: number;
  partial: number;
  pending: number;
  pending_p95_us: number | null;
  pending_max_us: number | null;
  fill_rate: number | null;
  valuation: { net: number | null; stale: boolean };
  rolling: {
    p99_us: number | null;
    orders_per_s: number | null;
    samples: number;
  };
};
export async function overview(live: boolean) {
  const query = live
    ? sql`select observed_at, metrics from tradepulse.live_overview`
    : sql`select statement_timestamp() observed_at,tradepulse.replay_metrics('SIM-01',3600000000) metrics`;
  const row = (await database().execute(query)).rows[0];
  if (!row?.metrics) throw Error("Session unavailable");
  const metrics = row.metrics as Metrics;
  const data = await orders(metrics.cursor_us);
  return {
    metrics,
    observedAt: new Date(row.observed_at as string).getTime(),
    points: series(data, metrics.cursor_us),
    recent: data.slice(-5).reverse(),
  };
}
