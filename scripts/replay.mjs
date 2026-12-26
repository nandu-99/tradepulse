import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Client } from "pg";
import { verifyReplay } from "./verify-replay.mjs";

const execution = "text text text bigint int int int";
const tables = {
  sessions: "text text int timestamptz int text",
  orders: "text text text text text int int int bigint",
  order_events: "text text bigint text text",
  market_prices: "text text bigint int",
  raw_executions: execution,
  exchange_executions: execution,
  executions: execution,
  position_history: "text text text text bigint int numeric numeric bigint",
  equity_history: "text bigint bigint bigint",
};

async function seed(client, fixtures) {
  await client.query("select pg_advisory_xact_lock(824023)");
  const existing = await client.query("select session_id,fixture_hash from tradepulse.sessions");
  const hashes = new Map(existing.rows.map(row => [row.session_id, row.fixture_hash]));
  const fresh = fixtures.filter(data => {
    const id = data.sessions[0][0];
    const hash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    if (hashes.has(id) && hashes.get(id) !== hash) throw Error("Fixture changed: " + id);
    data.sessions[0].push(hash);
    return !hashes.has(id);
  });
  for (const [table, types] of Object.entries(tables)) {
    const columns = types.split(" ").map((type, i) => `(r->>${i})::${type}`);
    const rows = fresh.flatMap(data => data[table]);
    for (let i = 0; i < rows.length; i += 10000) {
      await client.query(`insert into tradepulse.${table}
        select ${columns.join(",")} from jsonb_array_elements($1::jsonb) r`,
      [JSON.stringify(rows.slice(i, i + 10000))]);
    }
  }
  console.log("New sessions:", fresh.length);
}

async function run() {
  const direct = new URL(process.env.DIRECT_URL);
  if (direct.hostname.endsWith(".neon.tech")) direct.searchParams.set("sslmode", "verify-full");
  else if (!["localhost", "127.0.0.1"].includes(direct.hostname)) throw Error("Invalid database");
  const fixtures = JSON.parse(execFileSync("python3", ["-m", "simulator.generate"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
  const client = new Client({ connectionString: direct.href, connectionTimeoutMillis: 12000 });
  await client.connect();
  try {
    await client.query("begin");
    await seed(client, fixtures);
    await verifyReplay(client, fixtures, Object.keys(tables));
    await client.query("commit");
    console.log("Replay verified.");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

run().catch(error => {
  console.error("Replay import failed", error.code ?? error.name,
    error.code === "ERR_ASSERTION" || error.message.startsWith("Fixture changed:") ? error.message : "");
  process.exitCode = 1;
});
