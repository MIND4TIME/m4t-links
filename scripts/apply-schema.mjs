// Aplica db/*.sql à base no Neon (DATABASE_URL). Idempotente (create if not exists / on conflict do nothing).
import { Pool } from "@neondatabase/serverless";
import { readFileSync, readdirSync } from "node:fs";
process.loadEnvFile(".env.local");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
for (const f of readdirSync("db").filter((f) => f.endsWith(".sql")).sort()) {
  await pool.query(readFileSync(`db/${f}`, "utf8"));
  console.log("ok", f);
}
await pool.end();
