// Applies db/migrations/*.sql in name order.
// Usage: node --env-file=.env scripts/db-migrate.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "../src/pg.js";

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");

async function main() {
  const pool = getPool();
  await pool.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
  );

  const { rows } = await pool.query("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((row) => row.name));
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("commit");
    } catch (err) {
      await client.query("rollback");
      throw err;
    } finally {
      client.release();
    }
    console.log(`applied ${file}`);
    count += 1;
  }

  console.log(count ? `${count} migration(s) applied` : "migrations up to date");
  await pool.end();
}

main().catch((err) => {
  console.error("migrate failed:", err.message);
  process.exitCode = 1;
});
