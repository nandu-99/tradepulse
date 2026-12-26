import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

export async function setupMonitor(admin, direct) {
  const file = ".env.monitor";
  const secret = () => randomBytes(32).toString("hex");
  const url = new URL(direct);
  url.username = "tradepulse_monitor";
  if (!existsSync(file)) {
    url.password = secret();
    writeFileSync(file, `MONITOR_DATABASE_URL=${url.href}\nOPERATOR_TOKEN=${secret()}\nGRAFANA_WEBHOOK_SECRET=${secret()}\n`,
      {mode: 0o600, flag: "wx"});
  }
  const env = parseEnv(readFileSync(file, "utf8"));
  const stored = new URL(env.MONITOR_DATABASE_URL);
  if (stored.host !== url.host || stored.pathname !== url.pathname || stored.username !== url.username ||
      !/^[a-f0-9]{64}$/.test(stored.password)) throw Error("Monitor configuration mismatch");
  const result = await admin.query("select 1 from pg_roles where rolname='tradepulse_monitor'");
  if (!result.rowCount) await admin.query(`create role tradepulse_monitor login password '${stored.password}'`);
  await admin.query(`grant usage on schema tradepulse to tradepulse_monitor;
    grant select on tradepulse.operator_signal,tradepulse.shared_latency,tradepulse.reference_latency to tradepulse_grafana;
    grant execute on function tradepulse.latency_series(bigint,timestamptz) to tradepulse_grafana;
    grant select on tradepulse.monitor_history to tradepulse_monitor;
    grant execute on function tradepulse.control_run(text,bigint),
      tradepulse.receive_alert(bigint,text,timestamptz,timestamptz,float8) to tradepulse_monitor`);
}
