import "dotenv/config";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Readable } from "node:stream";
import { CATEGORIES } from "./catalog.js";
import {
  allTitles,
  deleteEpisode,
  deleteTitle,
  ensureSeeded,
  findEpisode,
  findEpisodeById,
  findTitle,
  publicCatalog,
  saveEpisode,
  saveTitle,
} from "./content.js";
import { assistantConfigured, assistantReply } from "./ai.js";
import { PLANS, getPlan } from "./plans.js";
import {
  adminOverview,
  grantPlan,
  getSubscription,
  isPremium,
  listUsers,
  logView,
  paymentHistory,
  revokeSubscription,
  stats,
  touchUser,
} from "./db.js";
import { recentWatches, recordWatch } from "./history.js";
import { bot, createInvoiceLink, startBot } from "./bot.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");
const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = process.env.BOT_TOKEN?.trim() || "";
const DEMO = !BOT_TOKEN;
// Allow the chat preview (a plain browser without Telegram initData) to open the
// app while a real bot token is configured. Never enable this in production.
const DEMO_ACCESS = process.env.DEMO_ACCESS === "1";
const DEMO_USER = { id: 999000001, first_name: "Demo", username: "demo_user" };
const STREAM_SECRET = process.env.STREAM_SECRET?.trim() || BOT_TOKEN || "dev-stream-secret";
const ADMIN_IDS = new Set(
  String(process.env.ADMIN_IDS || "")
    .split(",")
    .map((id) => Number(id.trim()))
    .filter(Boolean)
);

function isAdmin(userId, demoOk = false) {
  // In demo mode the preview user can inspect the admin panel.
  if (demoOk && userId === DEMO_USER.id) return true;
  return ADMIN_IDS.has(Number(userId));
}

/**
 * Demo access is only for local/preview hosts, never for a public (tunnel/domain)
 * origin — otherwise anyone with the URL would enter as the demo admin.
 */
function demoAccessAllowed(req) {
  if (!DEMO_ACCESS) return false;
  const host = String(req.hostname || "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host.endsWith(".freebuff.site") || host.endsWith(".local");
}

/** Short-lived signed URL for the same-origin video proxy. */
function signStream(episodeId, userId, ttlMs = 4 * 60 * 60 * 1000) {
  const exp = Date.now() + ttlMs;
  const sig = crypto.createHmac("sha256", STREAM_SECRET).update(`${episodeId}:${userId}:${exp}`).digest("base64url");
  return `/api/stream/${encodeURIComponent(episodeId)}?u=${userId}&exp=${exp}&sig=${sig}`;
}

function streamSignatureValid(episodeId, userId, exp, sig) {
  const expected = crypto.createHmac("sha256", STREAM_SECRET).update(`${episodeId}:${userId}:${exp}`).digest("base64url");
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "128kb" }));
app.use(
  express.static(PUBLIC_DIR, {
    etag: false,
    lastModified: false,
    maxAge: 0,
    extensions: ["html"],
    setHeaders: (res) => res.setHeader("Cache-Control", "no-store"),
  })
);

/** Validates Telegram WebApp initData and returns the user, or null. */
function verifyInitData(initData) {
  if (!BOT_TOKEN) return { user: null, reason: "no_bot_token" };
  if (!initData) return { user: null, reason: "empty_init_data" };
  try {
    // Parse manually (not URLSearchParams) to match Telegram's canonical form:
    // Telegram signs all fields EXCEPT "hash" (including "signature" if present).
    const pairs = initData.split("&").map((p) => {
      const i = p.indexOf("=");
      if (i < 0) return [p, ""];
      return [decodeURIComponent(p.slice(0, i)), decodeURIComponent(p.slice(i + 1).replace(/\+/g, " "))];
    });
    const hashEntry = pairs.find(([k]) => k === "hash");
    const hash = hashEntry ? hashEntry[1] : null;
    if (!hash) return { user: null, reason: "no_hash" };
    const fields = pairs.filter(([k]) => k !== "hash");
    const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
    // Telegram's bot-side hash historically includes every field except "hash".
    // Newer clients also send "signature"; some versions exclude it from the
    // bot-side hash, others keep it. Try both to stay compatible.
    const variants = [
      fields,                                    // exclude hash only
      fields.filter(([k]) => k !== "signature"), // exclude hash + signature
    ];
    let matched = false;
    const computedPrefixes = [];
    for (const v of variants) {
      const dcs = v.slice().sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, val]) => `${k}=${val}`).join("\n");
      const computed = crypto.createHmac("sha256", secret).update(dcs).digest("hex");
      computedPrefixes.push(computed.slice(0, 12));
      if (computed.length === hash.length) {
        try {
          if (crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hash))) { matched = true; break; }
        } catch {}
      }
    }
    if (!matched) {
      const keys = fields.map(([k]) => k).sort();
      console.warn("verifyInitData: hash_mismatch", JSON.stringify({
        keys, hasSignature: fields.some(([k]) => k === "signature"),
        initDataLen: initData.length, authDate: Number(get("auth_date") || 0),
        serverTime: Math.floor(Date.now() / 1000), hashPrefix: hash.slice(0, 12),
        computedPrefixes,
      }));
      return { user: null, reason: "hash_mismatch", debug: { keys, hasSignature: fields.some(([k]) => k === "signature"), initDataLen: initData.length, authDate: Number(get("auth_date") || 0), serverTime: Math.floor(Date.now() / 1000), hashPrefix: hash.slice(0, 12), computedPrefixes } };
    }

    const get = (k) => fields.find(([kk]) => kk === k)?.[1];
    const authDate = Number(get("auth_date") || 0);

    const nowSec = Math.floor(Date.now() / 1000);
    if (authDate <= 0 || nowSec - authDate > 60 * 60 * 24) {
      console.warn("verifyInitData: expired", { authDate, nowSec });
      return { user: null, reason: "expired_or_bad_auth_date" };
    }

    const rawUser = get("user");
    if (!rawUser) return { user: null, reason: "no_user" };
    const user = JSON.parse(rawUser);
    if (!user?.id) return { user: null, reason: "bad_user" };
    return { user: { id: Number(user.id), first_name: user.first_name, username: user.username, language_code: user.language_code }, reason: "ok" };
  } catch (err) {
    console.warn("verifyInitData: exception", err?.message);
    return { user: null, reason: "exception" };
  }
}

function auth(req, res, next) {
  const { user, reason } = verifyInitData(req.get("X-Telegram-Init-Data"));
  if (user) {
    touchUser(user);
    req.tgUser = user;
    req.demo = false;
    return next();
  }
  if (DEMO || demoAccessAllowed(req)) {
    touchUser(DEMO_USER);
    req.tgUser = DEMO_USER;
    req.demo = true;
    return next();
  }
  return res.status(401).json({ error: "invalid_init_data", reason, debug: reason === "hash_mismatch" ? (verifyInitData(req.get("X-Telegram-Init-Data")).debug || null) : null });
}

/**
 * Watch history comes from Prisma Postgres. The Mini App keeps working (with an
 * empty "continue watching" row) if the database is briefly unreachable.
 */
async function loadHistory(telegramId) {
  try {
    return await recentWatches(telegramId);
  } catch (err) {
    console.error("watch history load failed:", err.message);
    return [];
  }
}

async function sessionPayload(user, demo) {
  const sub = getSubscription(user.id);
  return {
    demo,
    admin: isAdmin(user.id, demo),
    ai: assistantConfigured(),
    user: { id: user.id, firstName: user.first_name, username: user.username },
    subscription: sub,
    premium: sub.active,
    plans: PLANS,
    categories: CATEGORIES,
    catalog: publicCatalog(sub.active),
    continueWatching: (await loadHistory(user.id)).map((v) => {
      const title = findTitle(v.titleId);
      return title ? { titleId: title.id, episodeId: v.episodeId, title: title.title, poster: title.poster } : null;
    }).filter(Boolean),
    stats: stats(),
  };
}

app.get("/api/health", (_req, res) =>
  res.json({ ok: true, demo: DEMO, demoAccess: DEMO_ACCESS, bot: Boolean(bot), ai: assistantConfigured() })
);

app.post("/api/session", auth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await sessionPayload(req.tgUser, req.demo));
});

app.post("/api/catalog", auth, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ catalog: publicCatalog(isPremium(req.tgUser.id)), categories: CATEGORIES });
});

app.post("/api/checkout", auth, async (req, res) => {
  const plan = getPlan(String(req.body?.planId || ""));
  if (!plan) return res.status(400).json({ error: "unknown_plan" });

  if (DEMO) {
    return res.json({ demo: true, message: "Demo rejim: haqiqiy to'lov o'rniga tarif faollashtirildi." });
  }
  try {
    const invoiceLink = await createInvoiceLink(plan.id, req.tgUser.id);
    res.json({ invoiceLink });
  } catch (err) {
    console.error("checkout error", err);
    res.status(502).json({ error: "invoice_failed" });
  }
});

// Demo-only shortcut so the preview is usable without a bot token.
app.post("/api/demo/activate", auth, async (req, res) => {
  if (!DEMO) return res.status(403).json({ error: "disabled" });
  const plan = getPlan(String(req.body?.planId || "month"));
  if (!plan) return res.status(400).json({ error: "unknown_plan" });
  grantPlan(req.tgUser.id, plan.id, 0, `demo-${Date.now()}`);
  res.json(await sessionPayload(req.tgUser, true));
});

app.post("/api/watch", auth, async (req, res) => {
  const { titleId, episodeId } = req.body || {};
  const found = findEpisode(String(titleId || ""), String(episodeId || ""));
  if (!found) return res.status(404).json({ error: "not_found" });

  const premium = isPremium(req.tgUser.id);
  if (found.episode.premium && !premium) {
    return res.status(402).json({ error: "premium_required", plans: PLANS });
  }
  // The admin dashboard still tallies watches in SQLite; the history the viewer
  // sees in "continue watching" is stored in Prisma Postgres.
  logView(req.tgUser.id, found.title.id, found.episode.id);
  try {
    await recordWatch(req.tgUser.id, found.title.id, found.episode.id);
  } catch (err) {
    console.error("watch history save failed:", err.message);
  }
  res.json({
    url: signStream(found.episode.id, req.tgUser.id),
    title: found.title.title,
    episode: { id: found.episode.id, number: found.episode.number, name: found.episode.name },
    upNext: found.title.episodes
      .filter((e) => e.number > found.episode.number)
      .map((e) => ({ id: e.id, number: e.number, name: e.name, premium: e.premium, locked: e.premium && !premium })),
  });
});

// Same-origin video proxy with Range support. Keeps source URLs private and
// avoids cross-origin media/CORS issues in the Mini App webview.
app.get("/api/stream/:episodeId", async (req, res) => {
  const episodeId = String(req.params.episodeId || "");
  const userId = Number(req.query.u);
  const exp = Number(req.query.exp);
  const sig = String(req.query.sig || "");

  if (!userId || !exp) return res.status(400).end();
  if (exp < Date.now()) return res.status(410).json({ error: "link_expired" });
  if (!streamSignatureValid(episodeId, userId, exp, sig)) return res.status(403).end();

  const found = findEpisodeById(episodeId);
  if (!found) return res.status(404).end();
  if (found.episode.premium && !isPremium(userId)) return res.status(402).end();

  try {
    const upstream = await fetch(found.episode.video, {
      headers: req.headers.range ? { Range: String(req.headers.range) } : {},
    });
    if (!upstream.ok && upstream.status !== 206) {
      console.error("stream upstream", upstream.status, found.episode.video);
      return res.status(502).json({ error: "source_unavailable" });
    }
    res.status(upstream.status);
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"]) {
      const v = upstream.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    res.setHeader("Cache-Control", "private, max-age=0, no-store");
    if (!upstream.body) return res.end();
    const stream = Readable.fromWeb(upstream.body);
    stream.on("error", () => res.destroy());
    req.on("close", () => stream.destroy());
    stream.pipe(res);
  } catch (err) {
    console.error("stream error", err.message);
    if (!res.headersSent) res.status(502).json({ error: "stream_failed" });
    else res.destroy();
  }
});

app.post("/api/profile", auth, async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    user: { id: req.tgUser.id, firstName: req.tgUser.first_name, username: req.tgUser.username },
    subscription: getSubscription(req.tgUser.id),
    continueWatching: await loadHistory(req.tgUser.id),
  });
});

/* ---------------- Admin API ---------------- */

function adminOnly(req, res, next) {
  if (!isAdmin(req.tgUser.id, req.demo)) return res.status(403).json({ error: "admin_only" });
  next();
}

app.post("/api/admin/overview", auth, adminOnly, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ overview: adminOverview(), payments: paymentHistory(15), paymentsPlans: PLANS });
});

app.post("/api/admin/users", auth, adminOnly, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ users: listUsers(String(req.body?.query || "")) });
});

app.post("/api/admin/user/subscription", auth, adminOnly, (req, res) => {
  const userId = Number(req.body?.userId);
  if (!userId) return res.status(400).json({ error: "userId_required" });
  const planId = req.body?.planId ? String(req.body.planId) : null;
  if (planId) {
    const plan = getPlan(planId);
    if (!plan) return res.status(400).json({ error: "unknown_plan" });
    grantPlan(userId, plan.id, 0, `admin-${userId}-${Date.now()}`);
  } else {
    revokeSubscription(userId);
  }
  res.json({ users: listUsers(String(req.body?.query || "")) });
});

app.post("/api/admin/titles", auth, adminOnly, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ titles: allTitles({ includeHidden: true }) });
});

app.post("/api/admin/title/save", auth, adminOnly, (req, res) => {
  try {
    const title = saveTitle(req.body || {});
    res.json({ title, titles: allTitles({ includeHidden: true }) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/admin/title/delete", auth, adminOnly, (req, res) => {
  const id = String(req.body?.id || "");
  if (!id) return res.status(400).json({ error: "id_required" });
  deleteTitle(id);
  res.json({ titles: allTitles({ includeHidden: true }) });
});

app.post("/api/admin/episode/save", auth, adminOnly, (req, res) => {
  try {
    const title = saveEpisode(req.body || {});
    res.json({ title, titles: allTitles({ includeHidden: true }) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post("/api/admin/episode/delete", auth, adminOnly, (req, res) => {
  const id = String(req.body?.id || "");
  if (!id) return res.status(400).json({ error: "id_required" });
  deleteEpisode(id);
  res.json({ titles: allTitles({ includeHidden: true }) });
});

/* ---------------- AI assistant ---------------- */

const aiHits = new Map();

app.post("/api/ai/chat", auth, async (req, res) => {
  const key = req.tgUser.id;
  const now = Date.now();
  const hits = (aiHits.get(key) || []).filter((t) => now - t < 60_000);
  if (hits.length >= 12) return res.status(429).json({ error: "rate_limited" });
  aiHits.set(key, [...hits, now]);

  const message = String(req.body?.message || "").slice(0, 1000);
  if (!message.trim()) return res.status(400).json({ error: "message_required" });

  try {
    const result = await assistantReply({
      message,
      history: Array.isArray(req.body?.history) ? req.body.history : [],
      isPremium: isPremium(req.tgUser.id),
    });
    res.set("Cache-Control", "no-store");
    res.json(result);
  } catch (err) {
    console.error("ai error", err);
    res.status(502).json({ error: "ai_failed" });
  }
});

app.use((_req, res) => res.status(404).json({ error: "not_found" }));

ensureSeeded();

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🌐 Mini App: http://0.0.0.0:${PORT}${DEMO ? " (demo rejim)" : ""}`);
});

startBot().catch((err) => console.error("Bot start failed:", err));
