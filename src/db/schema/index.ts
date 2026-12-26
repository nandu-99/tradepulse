import { sql } from "drizzle-orm";
import { check, integer, pgSchema, text } from "drizzle-orm/pg-core";

export const tradepulse = pgSchema("tradepulse");

export const sampleOrders = tradepulse.table("sample_orders", {
  id: text().primaryKey(),
  status: text({ enum: ["filled", "rejected"] }).notNull(),
  firstFillUs: integer("first_fill_us"),
}, (t) => [
  check("sample_status", sql`(${t.status} = 'filled' AND ${t.firstFillUs} IS NOT NULL AND ${t.firstFillUs} >= 0)
    OR (${t.status} = 'rejected' AND ${t.firstFillUs} IS NULL)`),
]);

export const sampleOverview = tradepulse.view("sample_overview").as((qb) =>
  qb.select({
    submitted: sql<number>`count(*)::int`.as("submitted"),
    filled: sql<number>`(count(*) filter (where status = 'filled'))::int`.as("filled"),
    rejected: sql<number>`(count(*) filter (where status = 'rejected'))::int`.as("rejected"),
    fillRate: sql<number | null>`(100.0 * count(*) filter (where status = 'filled') / nullif(count(*), 0))::float8`.as("fill_rate"),
    rejectionRate: sql<number | null>`(100.0 * count(*) filter (where status = 'rejected') / nullif(count(*), 0))::float8`.as("rejection_rate"),
  }).from(sampleOrders)
);
