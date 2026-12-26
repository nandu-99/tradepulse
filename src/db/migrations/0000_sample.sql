CREATE SCHEMA "tradepulse";
--> statement-breakpoint
CREATE TABLE "tradepulse"."sample_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"first_fill_us" integer,
	CONSTRAINT "sample_status" CHECK (("tradepulse"."sample_orders"."status" = 'filled' AND "tradepulse"."sample_orders"."first_fill_us" IS NOT NULL AND "tradepulse"."sample_orders"."first_fill_us" >= 0)
    OR ("tradepulse"."sample_orders"."status" = 'rejected' AND "tradepulse"."sample_orders"."first_fill_us" IS NULL))
);
--> statement-breakpoint
CREATE VIEW "tradepulse"."sample_overview" AS (select count(*)::int as "submitted", (count(*) filter (where status = 'filled'))::int as "filled", (count(*) filter (where status = 'rejected'))::int as "rejected", (100.0 * count(*) filter (where status = 'filled') / nullif(count(*), 0))::float8 as "fill_rate", (100.0 * count(*) filter (where status = 'rejected') / nullif(count(*), 0))::float8 as "rejection_rate" from "tradepulse"."sample_orders");