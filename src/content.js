import { db } from "./db.js";
import { TITLES } from "./catalog.js";

export const TYPES = ["anime", "kino", "serial"];

export function ensureSeeded() {
  const count = db.prepare("SELECT COUNT(*) AS c FROM titles").get().c;
  if (count > 0) return;

  const insertTitle = db.prepare(
    `INSERT INTO titles (id, type, title, original, year, rating, age, genres, poster, slogan, description, featured, hidden, sort, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertEpisode = db.prepare(
    `INSERT INTO episodes (id, title_id, number, name, video, premium, duration, sort)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const now = Date.now();

  TITLES.forEach((t, index) => {
    insertTitle.run(
      t.id,
      t.type,
      t.title,
      t.original ?? null,
      t.year ?? null,
      t.rating ?? 0,
      t.age ?? "0+",
      JSON.stringify(t.genres ?? []),
      JSON.stringify(t.poster ?? {}),
      t.slogan ?? null,
      t.description ?? "",
      t.featured ? 1 : 0,
      0,
      index,
      now,
      now
    );
    t.episodes.forEach((e, epIndex) => {
      insertEpisode.run(e.id, t.id, e.number, e.name, e.video, e.premium ? 1 : 0, e.duration ?? "", epIndex);
    });
  });
}

function toTitle(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    original: row.original,
    year: row.year,
    rating: row.rating,
    age: row.age,
    genres: JSON.parse(row.genres || "[]"),
    poster: JSON.parse(row.poster || "{}"),
    slogan: row.slogan,
    description: row.description,
    featured: Boolean(row.featured),
    hidden: Boolean(row.hidden),
    episodes: [],
  };
}

function toEpisode(row) {
  return {
    id: row.id,
    titleId: row.title_id,
    number: row.number,
    name: row.name,
    video: row.video,
    premium: Boolean(row.premium),
    duration: row.duration,
  };
}

export function allTitles({ includeHidden = false } = {}) {
  const rows = db
    .prepare(`SELECT * FROM titles ${includeHidden ? "" : "WHERE hidden = 0"} ORDER BY sort, created_at`)
    .all();
  const episodes = db.prepare("SELECT * FROM episodes ORDER BY number, sort").all();

  const map = new Map(rows.map((r) => [r.id, toTitle(r)]));
  for (const e of episodes) {
    const title = map.get(e.title_id);
    if (title) title.episodes.push(toEpisode(e));
  }
  return rows.map((r) => map.get(r.id));
}

export function findTitle(id) {
  const title = allTitles({ includeHidden: true }).find((t) => t.id === id);
  return title || null;
}

export function findEpisode(titleId, episodeId) {
  const title = findTitle(titleId);
  if (!title) return null;
  const episode = title.episodes.find((e) => e.id === episodeId);
  return episode ? { title, episode } : null;
}

export function findEpisodeById(episodeId) {
  const row = db.prepare("SELECT * FROM episodes WHERE id = ?").get(episodeId);
  if (!row) return null;
  const title = findTitle(row.title_id);
  return title ? { title, episode: toEpisode(row) } : null;
}

export function publicCatalog(isPremium) {
  return allTitles().map((t) => ({
    id: t.id,
    type: t.type,
    title: t.title,
    original: t.original,
    year: t.year,
    rating: t.rating,
    age: t.age,
    genres: t.genres,
    poster: t.poster,
    slogan: t.slogan || null,
    description: t.description,
    featured: t.featured,
    episodes: t.episodes.map((e) => ({
      id: e.id,
      number: e.number,
      name: e.name,
      duration: e.duration,
      premium: e.premium,
      locked: e.premium && !isPremium,
    })),
  }));
}

/* ---------------- Admin mutations ---------------- */

const isHttpUrl = (value) => /^https?:\/\/.+/.test(String(value || ""));

const slug = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function saveTitle(input) {
  const id = slug(input.id || input.title);
  if (!id) throw new Error("ID yoki nom kerak");
  if (!TYPES.includes(input.type)) throw new Error("Tur noto'g'ri");
  const title = String(input.title || "").trim();
  if (!title) throw new Error("Nom kerak");

  const rating = Math.min(10, Math.max(0, Number(input.rating) || 0));
  const year = Number(input.year) || new Date().getFullYear();
  const genres = Array.isArray(input.genres)
    ? input.genres
    : String(input.genres || "")
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);

  const poster = {
    from: /^#[0-9a-fA-F]{6}$/.test(input.posterFrom) ? input.posterFrom : "#7c3aed",
    to: /^#[0-9a-fA-F]{6}$/.test(input.posterTo) ? input.posterTo : "#db2777",
    glyph: String(input.posterGlyph || "🎬").slice(0, 4),
  };

  const existing = db.prepare("SELECT id FROM titles WHERE id = ?").get(id);
  const now = Date.now();
  if (existing) {
    db.prepare(
      `UPDATE titles SET type=?, title=?, original=?, year=?, rating=?, age=?, genres=?, poster=?, slogan=?, description=?, featured=?, hidden=?, updated_at=? WHERE id=?`
    ).run(
      input.type,
      title,
      input.original || null,
      year,
      rating,
      input.age || "0+",
      JSON.stringify(genres),
      JSON.stringify(poster),
      input.slogan || null,
      input.description || "",
      input.featured ? 1 : 0,
      input.hidden ? 1 : 0,
      now,
      id
    );
  } else {
    const sort = (db.prepare("SELECT COALESCE(MAX(sort), 0) AS s FROM titles").get().s || 0) + 1;
    db.prepare(
      `INSERT INTO titles (id, type, title, original, year, rating, age, genres, poster, slogan, description, featured, hidden, sort, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.type,
      title,
      input.original || null,
      year,
      rating,
      input.age || "0+",
      JSON.stringify(genres),
      JSON.stringify(poster),
      input.slogan || null,
      input.description || "",
      input.featured ? 1 : 0,
      input.hidden ? 1 : 0,
      sort,
      now,
      now
    );
  }
  return findTitle(id);
}

export function deleteTitle(id) {
  db.prepare("DELETE FROM episodes WHERE title_id = ?").run(id);
  return db.prepare("DELETE FROM titles WHERE id = ?").run(id).changes > 0;
}

export function saveEpisode(input) {
  const titleId = String(input.titleId || "");
  if (!db.prepare("SELECT id FROM titles WHERE id = ?").get(titleId)) throw new Error("Kontent topilmadi");
  if (!isHttpUrl(input.video)) throw new Error("Video https:// manzil bo'lishi kerak");

  const id = slug(input.id || `${titleId}-${input.number || Date.now()}`);
  if (!id) throw new Error("Qism ID kerak");

  const number = Math.max(0, Number(input.number) || 0);
  const name = String(input.name || `${number}-qism`).slice(0, 80);
  const duration = String(input.duration || "").slice(0, 20);
  const premium = input.premium ? 1 : 0;
  const existing = db.prepare("SELECT id FROM episodes WHERE id = ?").get(id);

  if (existing) {
    db.prepare(
      "UPDATE episodes SET title_id=?, number=?, name=?, video=?, premium=?, duration=? WHERE id=?"
    ).run(titleId, number, name, input.video, premium, duration, id);
  } else {
    const sort = (db.prepare("SELECT COALESCE(MAX(sort), 0) AS s FROM episodes WHERE title_id = ?").get(titleId).s || 0) + 1;
    db.prepare(
      "INSERT INTO episodes (id, title_id, number, name, video, premium, duration, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(id, titleId, number, name, input.video, premium, duration, sort);
  }
  return findTitle(titleId);
}

export function deleteEpisode(id) {
  return db.prepare("DELETE FROM episodes WHERE id = ?").run(id).changes > 0;
}
