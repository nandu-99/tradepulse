import { readFile } from "node:fs/promises";
import { Client } from "pg";
import assert from "node:assert/strict";
const db = new Client({ connectionString: process.env.DIRECT_URL });
await db.connect();
try {
  await db.query("begin read only");
  await db.query("set local role tradepulse_grafana");
  for (const name of ["operations", "reference", "analytics", "shared"]) {
    const dashboard = JSON.parse(
      await readFile("grafana/" + name + ".json", "utf8"),
    );
    assert.equal(
      new Set(dashboard.panels.map((p) => p.id)).size,
      dashboard.panels.length,
    );
    for (const p of dashboard.panels) {
      const { rows } = await db.query(p.targets[0].rawSql);
      if (name !== "shared") assert.ok(rows.length, p.title);
      if (name === "analytics" && p.id === 1)
        assert.equal(Number(rows[0].Net), -22303.3);
      if (name === "reference" && p.id === 1)
        assert.equal(rows[0].Submitted, 10000);
    }
    console.log(name, dashboard.panels.length, "panels verified");
  }
} finally {
  await db.end();
}
