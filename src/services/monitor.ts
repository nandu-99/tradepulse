import { Pool } from "pg";

let pool: Pool | undefined;

function monitor() {
  const connectionString = process.env.MONITOR_DATABASE_URL;
  if (!connectionString) throw Error("Missing monitor configuration");
  if (!pool) {
    pool = new Pool({connectionString, max: 2, connectionTimeoutMillis: 8000, query_timeout: 10000});
    pool.on("error", () => console.error("Monitor connection lost"));
  }
  return pool;
}

export async function control(action: "start" | "stop" | "status", id?: string) {
  if (action === "status") {
    return (await monitor().query("select * from tradepulse.monitor_history order by run_id desc limit 5")).rows;
  }
  const { rows } = await monitor().query("select * from tradepulse.control_run($1,$2)", [action,id]);
  return rows[0]?.run_id ? rows[0] : null;
}

export type Transition = {
  run: string;
  status: "firing" | "resolved";
  start: string;
  end: string | null;
  value: number | null;
};

export async function record(event: Transition) {
  const { rows } = await monitor().query("select tradepulse.receive_alert($1,$2,$3,$4,$5) accepted",
    [event.run, event.status, event.start, event.end, event.value]);
  return rows[0].accepted;
}
