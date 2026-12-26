import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Client } from "pg";

const db = new Client({connectionString:process.env.GRAFANA_URL,connectionTimeoutMillis:10000});
try {
  await db.connect();
  for (const mode of ["reference","shared"]) {
    const dashboard = JSON.parse(readFileSync(`grafana/${mode}.json`, "utf8"));
    for (const panel of dashboard.panels) {
      const {rows} = await db.query(panel.targets[0].rawSql);
      if (panel.type === "stat") assert.equal(rows.length,1);
      else if (mode === "reference" && panel.type === "timeseries") assert.equal(rows.length,360);
      else if (mode === "reference") assert.ok(rows.length, panel.title);
      if (mode === "shared" && panel.id === 1) {
        assert.equal(panel.type, "table");
        assert.equal(panel.options.showHeader, true);
        assert.equal(panel.targets[0].format, "table");
        assert.equal(rows.length, 1);
        const row = rows[0];
        assert.deepEqual(Object.keys(row), [
          "Submitted", "Fully filled", "Rejected", "Cancelled", "Partial",
          "Awaiting first fill", "Pending P95", "Oldest pending"
        ]);
        const pending = row["Awaiting first fill"];
        assert.equal(row.Submitted, row["Fully filled"] + row.Rejected + row.Cancelled + row.Partial + pending);
        if (pending <= 1) assert.equal(row["Pending P95"], row["Oldest pending"]);
        if (!pending) assert.equal(row["Oldest pending"], null);
        else assert.ok(row["Pending P95"] >= 0 && row["Pending P95"] <= row["Oldest pending"]);
      }
      if (panel.id === 7 && mode === "reference") {
        const high = rows.filter(row => row.P99 > 40);
        assert.ok(high.length > 6 && rows.at(-1).P99 < 10);
        console.log("First and last points above 40 ms (UTC)",high[0].time,high.at(-1).time);
      }
    }
    console.log(mode,dashboard.panels.length,"panels verified");
  }
  const {rows} = await db.query(readFileSync("grafana/severe.sql","utf8"));
  assert.equal(rows.length,1);
  console.log("Operator signal",rows[0]);
} catch (error) {
  console.error("Monitoring check failed",error.code ?? error.name);
  process.exitCode=1;
} finally {
  await db.end();
}
