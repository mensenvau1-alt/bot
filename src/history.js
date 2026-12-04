import { getPool } from "./pg.js";

function configured() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Watch history ("continue watching"), stored in Prisma Postgres.
 * Kept separate from the SQLite tally in db.js, which only feeds admin stats.
 */

/** Saves one watched episode and returns the stored row. */
export async function recordWatch(telegramId, titleId, episodeId) {
  if (!configured()) return null;
  const { rows } = await getPool().query(
    "INSERT INTO watch_history (telegram_id, title_id, episode_id) VALUES ($1, $2, $3) " +
      "RETURNING id, title_id AS \"titleId\", episode_id AS \"episodeId\", created_at AS \"watchedAt\"",
    [telegramId, titleId, episodeId]
  );
  return rows[0];
}

/** Latest watched episode per title, newest first. */
export async function recentWatches(telegramId, limit = 8) {
  if (!configured()) return [];
  const { rows } = await getPool().query(
    "SELECT latest.\"titleId\", latest.\"episodeId\", latest.\"watchedAt\" FROM (" +
      "  SELECT DISTINCT ON (title_id) title_id AS \"titleId\", episode_id AS \"episodeId\", created_at AS \"watchedAt\"" +
      "  FROM watch_history WHERE telegram_id = $1" +
      "  ORDER BY title_id, created_at DESC" +
      ") latest ORDER BY latest.\"watchedAt\" DESC LIMIT $2",
    [telegramId, limit]
  );
  return rows;
}
