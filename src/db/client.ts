import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing DATABASE_URL");
  const pool = new Pool({ connectionString, max: 3, connectionTimeoutMillis: 8000, query_timeout: 10000 });
  pool.on("error", () => console.error("Idle database connection lost"));
  return drizzle(pool);
}

let db: ReturnType<typeof connect> | undefined;

export function database() {
  return db ??= connect();
}
