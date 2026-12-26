import { sql } from "drizzle-orm";
import { database } from "../db/client";
import { sampleOverview } from "../db/schema";

export async function checkHealth() {
  await database().execute(sql`select 1`);
  return { status: "ok", database: "connected" };
}

export async function loadOverview() {
  const [metrics] = await database().select().from(sampleOverview);
  if (!metrics) throw new Error("Missing sample summary");
  return metrics;
}
