import { Client } from "pg";
const [session, venue, execution] = process.argv.slice(2);
if (!session || !venue || !execution)
  throw Error("Use npm run acknowledge -- <session> <venue> <execution>");
if (!process.env.MONITOR_DATABASE_URL)
  throw Error("Missing operator configuration");
const db = new Client({
  connectionString: process.env.MONITOR_DATABASE_URL,
  connectionTimeoutMillis: 8000,
});
try {
  await db.connect();
  const { rows } = await db.query(
    "select tradepulse.acknowledge_discrepancy($1,$2,$3) as reviewed",
    [session, venue, execution],
  );
  if (rows[0].reviewed)
    console.log("Acknowledged at", rows[0].reviewed.toISOString());
  else {
    console.error("No matching discrepancy");
    process.exitCode = 1;
  }
} catch (error) {
  console.error("Acknowledgement unavailable", error.code ?? error.name);
  process.exitCode = 1;
} finally {
  await db.end();
}
