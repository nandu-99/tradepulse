import { sql } from "drizzle-orm";
import { database } from "../db/client";

export async function loadReplay() {
  const { rows } = await database().execute(sql`
    select observed_at, metrics from tradepulse.live_overview
  `);
  if (!rows[0]?.metrics) throw new Error("Missing reference session");
  return { simulation: true, ...rows[0] };
}
