import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DAY_MS, getPlan } from "./plans.js";

const dbPath = process.env.DB_PATH || "data/app.db";
fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS users (
    telegram_id INTEGER PRIMARY KEY,
    username TEXT,
    first_name TEXT,
    language TEXT,
    created_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    telegram_id INTEGER PRIMARY KEY,
    plan TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id INTEGER NOT NULL,
    plan TEXT NOT NULL,
    stars INTEGER NOT NULL,
    charge_id TEXT UNIQUE,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id INTEGER NOT NULL,
    title_id TEXT NOT NULL,
    episode_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS titles (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    original TEXT,
    year INTEGER,
    rating REAL DEFAULT 0,
    age TEXT DEFAULT '0+',
    genres TEXT DEFAULT '[]',
    poster TEXT DEFAULT '{}',
    slogan TEXT,
    description TEXT DEFAULT '',
    featured INTEGER DEFAULT 0,
    hidden INTEGER DEFAULT 0,
    sort INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS episodes (
    id TEXT PRIMARY KEY,
    title_id TEXT NOT NULL,
    number INTEGER NOT NULL,
    name TEXT NOT NULL,
    video TEXT NOT NULL,
    premium INTEGER DEFAULT 0,
    duration TEXT DEFAULT '',
    sort INTEGER DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_episodes_title ON episodes(title_id);
`);

const TRIAL_DAYS = Number(process.env.TRIAL_DAYS ?? 3);

export function touchUser(tgUser) {
  const now = Date.now();
  const existing = db
    .prepare("SELECT telegram_id FROM users WHERE telegram_id = ?")
    .get(tgUser.id);

  if (existing) {
    db.prepare("UPDATE users SET username = ?, first_name = ?, last_seen = ? WHERE telegram_id = ?").run(
      tgUser.username ?? null,
      tgUser.first_name ?? null,
      now,
      tgUser.id
    );
    return;
  }

  db.prepare(
    "INSERT INTO users (telegram_id, username, first_name, language, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(tgUser.id, tgUser.username ?? null, tgUser.first_name ?? null, tgUser.language_code ?? null, now, now);

  // The demo user starts without a subscription so the paywall is visible in preview.
  if (TRIAL_DAYS > 0 && tgUser.id !== 999000001) {
    db.prepare(
      "INSERT OR REPLACE INTO subscriptions (telegram_id, plan, expires_at, updated_at) VALUES (?, ?, ?, ?)"
    ).run(tgUser.id, "trial", now + TRIAL_DAYS * DAY_MS, now);
  }
}

export function getSubscription(telegramId) {
  const row = db.prepare("SELECT * FROM subscriptions WHERE telegram_id = ?").get(telegramId);
  if (!row) return { active: false, plan: null, expiresAt: null, daysLeft: 0 };
  const active = row.expires_at > Date.now();
  return {
    active,
    plan: row.plan,
    expiresAt: row.expires_at,
    daysLeft: active ? Math.max(1, Math.ceil((row.expires_at - Date.now()) / DAY_MS)) : 0,
  };
}

export function isPremium(telegramId) {
  return getSubscription(telegramId).active;
}

/** Extends the current subscription or starts a new one. */
export function grantPlan(telegramId, planId, stars = 0, chargeId = null) {
  const plan = getPlan(planId);
  if (!plan) throw new Error(`Unknown plan: ${planId}`);

  const now = Date.now();
  const current = db.prepare("SELECT expires_at FROM subscriptions WHERE telegram_id = ?").get(telegramId);
  const base = current && current.expires_at > now ? current.expires_at : now;
  const expiresAt = base + plan.days * DAY_MS;

  db.prepare(
    "INSERT INTO subscriptions (telegram_id, plan, expires_at, updated_at) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(telegram_id) DO UPDATE SET plan = excluded.plan, expires_at = excluded.expires_at, updated_at = excluded.updated_at"
  ).run(telegramId, plan.id, expiresAt, now);

  db.prepare(
    "INSERT OR IGNORE INTO payments (telegram_id, plan, stars, charge_id, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(telegramId, plan.id, stars, chargeId, now);

  return getSubscription(telegramId);
}

export function logView(telegramId, titleId, episodeId) {
  db.prepare("INSERT INTO views (telegram_id, title_id, episode_id, created_at) VALUES (?, ?, ?, ?)").run(
    telegramId,
    titleId,
    episodeId,
    Date.now()
  );
}

export function stats() {
  const users = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  const active = db
    .prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE expires_at > ?")
    .get(Date.now()).c;
  const payments = db.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(stars), 0) AS s FROM payments").get();
  return { users, active, payments: payments.c, stars: payments.s };
}

/* ---------------- Admin ---------------- */

export function adminOverview() {
  const now = Date.now();
  const count = (sql, ...args) => db.prepare(sql).get(...args).c;
  const payments = db.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(stars), 0) AS s FROM payments").get();
  const recentPayments = db
    .prepare(
      "SELECT p.id, p.telegram_id AS userId, p.plan, p.stars, p.created_at AS createdAt, u.username " +
        "FROM payments p LEFT JOIN users u ON u.telegram_id = p.telegram_id ORDER BY p.created_at DESC LIMIT 10"
    )
    .all();
  const topTitles = db
    .prepare("SELECT title_id AS titleId, COUNT(*) AS views FROM views GROUP BY title_id ORDER BY views DESC LIMIT 6")
    .all();

  return {
    users: count("SELECT COUNT(*) AS c FROM users"),
    active: db.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE expires_at > ?").get(now).c,
    payments: payments.c,
    stars: payments.s,
    views: count("SELECT COUNT(*) AS c FROM views"),
    titles: count("SELECT COUNT(*) AS c FROM titles"),
    episodes: count("SELECT COUNT(*) AS c FROM episodes"),
    recentPayments,
    topTitles,
  };
}

export function listUsers(query = "", limit = 50) {
  const like = `%${String(query).trim()}%`;
  const rows = db
    .prepare(
      "SELECT u.telegram_id AS id, u.username, u.first_name AS firstName, u.created_at AS createdAt, " +
        "u.last_seen AS lastSeen, s.plan, s.expires_at AS expiresAt " +
        "FROM users u LEFT JOIN subscriptions s ON s.telegram_id = u.telegram_id " +
        "WHERE (? = '%%' OR u.username LIKE ? OR u.first_name LIKE ? OR CAST(u.telegram_id AS TEXT) LIKE ?) " +
        "ORDER BY u.last_seen DESC LIMIT ?"
    )
    .all(like, like, like, like, limit);

  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    premium: Boolean(r.expiresAt && r.expiresAt > now),
    daysLeft: r.expiresAt ? Math.max(0, Math.ceil((r.expiresAt - now) / DAY_MS)) : 0,
  }));
}

export function revokeSubscription(userId) {
  return db.prepare("DELETE FROM subscriptions WHERE telegram_id = ?").run(userId).changes > 0;
}

export function paymentHistory(limit = 30) {
  return db
    .prepare(
      "SELECT p.id, p.telegram_id AS userId, p.plan, p.stars, p.created_at AS createdAt, u.username " +
        "FROM payments p LEFT JOIN users u ON u.telegram_id = p.telegram_id ORDER BY p.created_at DESC LIMIT ?"
    )
    .all(limit);
}
