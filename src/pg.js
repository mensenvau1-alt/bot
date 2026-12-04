import pg from "pg";

/**
 * Shared Prisma Postgres pool for server code only (never import this from a
 * browser script). The connection string comes from the git-ignored .env —
 * `dotenv/config` is loaded at the top of server.js.
 */
const POOL = Symbol.for("anikino.pg.pool");

export function getPool() {
  if (globalThis[POOL]) return globalThis[POOL];

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set — add it to .env (see .env.example)");
  }

  const pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 30_000 });
  // An idle client erroring must not take the whole Mini App down.
  pool.on("error", (err) => console.error("postgres pool error:", err.message));
  globalThis[POOL] = pool;
  return pool;
}
