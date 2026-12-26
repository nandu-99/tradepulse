import { Client } from "pg";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
// Generate compact, immutable supplements for the existing read-only app role.
const client = new Client({ connectionString: process.env.DIRECT_URL });
if (
  !["localhost", "127.0.0.1"].includes(new URL(process.env.DIRECT_URL).hostname)
)
  throw Error("Use a local fixture database");
await client.connect();
try {
  const reports = {},
    lab = {};
  for (const id of [
    "SIM-01",
    "baseline",
    "slow",
    "severe",
    "rejections",
    "feed",
    "duplicate",
    "mismatch",
    "loss",
    "volume",
  ]) {
    const cut = id === "SIM-01" ? 3600 : 360;
    const query = async (sql) => (await client.query(sql, [id])).rows;
    const [{ m, details }] = await query(
      `select tradepulse.replay_metrics($1,${cut}000000::bigint) m, tradepulse.closing_details($1) details`,
    );
    const { curve, books, issues } = details;
    assert.equal(curve.at(-1).net, m.valuation.net);
    assert.equal(
      +books.reduce((n, b) => n + b.net, 0).toFixed(2),
      m.valuation.net,
    );
    reports[id] = details;
    if (id === "SIM-01") continue;
    const points =
      await query(`with ticks as materialized (select t,tradepulse.replay_metrics($1,t) m from generate_series(0::bigint,360000000,10000000) t)
select t::float8+1860000000 t,(m#>>'{rolling,p99_us}')::float/1000 p99,coalesce((m#>>'{rolling,orders_per_s}')::float,0) rate,(m#>>'{rolling,samples}')::int samples,
case $1 when 'rejections' then (m#>>'{rolling,rejection_rate}')::float
when 'feed' then (m#>>'{valuation,feed_age_us}')::float/1e6
when 'loss' then (m#>>'{valuation,net}')::float
when 'duplicate' then (select count(*)-count(distinct execution_id) from tradepulse.raw_executions where session_id=$1 and offset_us<=t)
when 'mismatch' then case when t=360000000 then ${issues.length} else 0 end
when 'volume' then (m#>>'{rolling,orders_per_s}')::float
else (m#>>'{rolling,p99_us}')::float/1000 end signal
from ticks order by t`);
    lab[id] = points.map((p) =>
      Object.fromEntries(
        Object.entries(p).map(([k, v]) => [k, v === null ? v : +v.toFixed(5)]),
      ),
    );
  }
  for (const [file, data] of Object.entries({ reports, lab })) {
    await writeFile(
      "src/services/" + file + ".json",
      JSON.stringify(data) + "\n",
    );
  }
} finally {
  await client.end();
}
