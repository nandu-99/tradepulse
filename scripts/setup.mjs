import { setupMonitor } from "./monitor-setup.mjs";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const roles = ["tradepulse_app", "tradepulse_grafana"];
const file = ".env.readers";

function reader(user, direct) {
  const url = new URL(direct);
  url.username = user;
  url.password = randomBytes(24).toString("hex");
  if (user === roles[0] && url.hostname.endsWith(".neon.tech")) {
    url.hostname = url.hostname.replace(".", "-pooler.");
  }
  return url;
}

function credentials(direct) {
  if (!existsSync(file)) {
    const app = reader(roles[0], direct);
    const grafana = reader(roles[1], direct);
    writeFileSync(file, `DATABASE_URL=${app.href}\nGRAFANA_URL=${grafana.href}\n`, {mode: 0o600, flag: "wx"});
  }
  const env = parseEnv(readFileSync(file, "utf8"));
  return [env.DATABASE_URL, env.GRAFANA_URL].map((value, i) => {
    const url = new URL(value);
    const expected = reader(roles[i], direct);
    if (url.host !== expected.host || url.pathname !== expected.pathname ||
        url.username !== expected.username || !/^[a-f0-9]{48}$/.test(url.password)) {
      throw Error("Reader configuration mismatch");
    }
    return url;
  });
}

async function setup() {
  const direct = new URL(process.env.DIRECT_URL);
  const local = ["localhost", "127.0.0.1"].includes(direct.hostname);
  if (!local && (!direct.hostname.endsWith(".neon.tech") || direct.hostname.includes("-pooler."))) {
    throw Error("Expected direct Neon host");
  }
  if (!local) direct.searchParams.set("sslmode", "verify-full");
  const admin = new Client({connectionString: direct.href, connectionTimeoutMillis: 12000});
  await admin.connect();
  try {
    const readers = credentials(direct);
    await migrate(drizzle(admin), {migrationsFolder: "src/db/migrations"});
    await admin.query("begin");
    await admin.query(`insert into tradepulse.sample_orders (id, status, first_fill_us)
      values ('S1','filled',1200),('S2','filled',2400),('S3','filled',3100),('S4','rejected',null)
      on conflict (id) do nothing`);
    for (const {username, password} of readers) {
      const existing = await admin.query("select 1 from pg_roles where rolname=$1", [username]);
      if (!existing.rowCount) {
        await admin.query(`create role ${username} login password '${password}'`);
      }
      await admin.query(`grant usage on schema tradepulse to ${username}`);
      await admin.query(`grant select on tradepulse.sample_overview,
        tradepulse.live_overview, tradepulse.live_events to ${username}`);
      await admin.query(`grant execute on function tradepulse.replay_metrics(text,bigint),
        tradepulse.order_snapshot(text,bigint) to ${username}`);
    }
    await admin.query(readFileSync("scripts/post-trade.sql","utf8"));
    await setupMonitor(admin, direct);
    await admin.query(readFileSync("scripts/acknowledgements.sql","utf8"));
    await admin.query("commit");
    for (const url of readers) {
      const client = new Client({connectionString: url.href, connectionTimeoutMillis: 12000});
      await client.connect();
      try {
        const result = await client.query(`select *, has_table_privilege(current_user,
          'tradepulse.sample_orders','SELECT,INSERT,UPDATE,DELETE') as raw_access from tradepulse.sample_overview`);
        const row = result.rows[0];
        if (row.raw_access || row.submitted !== 4 || row.filled !== 3 || row.rejected !== 1 ||
            row.fill_rate !== 75 || row.rejection_rate !== 25) throw Error("Verification failed");
        console.log(url.username, "verified", row);
      } finally {
        await client.end();
      }
    }
    const localEnv = readFileSync(".env.local", "utf8");
    if (/^DATABASE_URL=$/m.test(localEnv)) {
      writeFileSync(".env.local", localEnv.replace(/^DATABASE_URL=$/m, `DATABASE_URL=${readers[0].href}`));
    }
  } finally {
    await admin.end();
  }
}

setup().catch(error => {
  console.error("Setup failed:", error.code ?? error.name, "Check DIRECT_URL, migrations and .env.readers.");
  process.exitCode = 1;
});
