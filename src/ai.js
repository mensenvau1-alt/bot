import { allTitles } from "./content.js";
import { PLANS } from "./plans.js";

// OpenAI-compatible provider (recommended: Z.ai, https://api.z.ai/api/paas/v4).
const AI_KEY = process.env.ZAI_API_KEY?.trim() || process.env.AI_API_KEY?.trim() || "";
const AI_BASE = (process.env.ZAI_API_BASE || process.env.AI_BASE_URL || "https://api.z.ai/api/paas/v4").replace(/\/+$/, "");
const AI_MODEL = process.env.AI_MODEL?.trim() || "glm-4-flash";

export const assistantConfigured = () => Boolean(AI_KEY);

const norm = (value = "") => String(value).toLowerCase();

/** Cheap local ranking over the catalog, used for suggestions and as fallback. */
export function rankTitles(message, limit = 4) {
  const catalog = allTitles();
  const words = norm(message)
    .split(/[^a-z0-9а-яёʻ'’]+/)
    .filter((w) => w.length > 2);

  const scored = catalog.map((t) => {
    const hay = norm([t.title, t.original, t.description, t.genres.join(" "), t.type].join(" "));
    let score = 0;
    for (const w of words) if (hay.includes(w)) score += 3;
    if (t.featured) score += 1;
    return { t, score };
  });

  scored.sort((a, b) => b.score - a.score || b.t.rating - a.t.rating);
  const matched = scored.filter((s) => s.score > 0).slice(0, limit);
  const chosen = matched.length ? matched : scored.slice(0, Math.min(limit, 3));
  return chosen.map((s) => s.t);
}

function plansText() {
  return PLANS.map((p) => `• ${p.name} — ${p.stars} ⭐ (${p.days} kun)`).join("\n");
}

function heuristicReply(message) {
  const q = norm(message);
  const picked = rankTitles(message);
  const list = picked
    .slice(0, 3)
    .map((t) => `«${t.title}» (${t.year}, ★ ${Number(t.rating).toFixed(1)})`)
    .join(", ");

  if (/premium|tarif|obuna|to'lov|toʻlov|stars|yulduz/.test(q)) {
    return {
      reply: `Premium barcha anime, kino va seriallarni reklamasiz, Full HD sifatda ochadi.\n\nTariflar:\n${plansText()}\n\nObuna avtomatik yangilanmaydi — muddati tugasa, o'zingiz uzaytirasiz. To'lov Telegram Stars orqali «Premium» bo'limida amalga oshiriladi.`,
      titles: [],
    };
  }
  if (/salom|assalom|privet|qalaysan|qanday/.test(q)) {
    return {
      reply: "Salom! Men AniKino yordamchisiman. Qanday janrni yoqtirasiz — anime, kino yoki serial? Nom yoki kayfiyatni yozing, mos kontentni tavsiya qilaman.",
      titles: [],
    };
  }
  if (!q.trim()) {
    return { reply: "Savolingizni yozing yoki quyidagi tavsiyalardan birini tanlang.", titles: [] };
  }
  return {
    reply: `So'rovingiz bo'yicha shu kontentni tavsiya qilaman: ${list}. Batafsil ma'lumot uchun kartochkani bosing. Yana nimani ko'rishni xohlaysiz?`,
    titles: picked.slice(0, 3).map((t) => cardOf(t)),
  };
}

const cardOf = (t) => ({ id: t.id, title: t.title, year: t.year, type: t.type, rating: t.rating, poster: t.poster });

async function llmReply(message, history, isPremium) {
  const catalog = allTitles()
    .map((t) => `- ${t.id}: ${t.title} (${t.type}, ${t.year}, ★${Number(t.rating).toFixed(1)}, janrlar: ${t.genres.join(", ")})${t.hidden ? " [yashirin]" : ""}`)
    .join("\n");

  const system = `Siz AniKino mini ilovasining AI yordamchisiz. Foydalanuvchi anime, kino va seriallar haqida savol beradi.
Qoidalar:
- Har doim o'zbek tilida, qisqa va do'stona javob bering (2-4 jumla).
- Faqat quyidagi katalogdan tavsiya qiling, o'ylab topilgan nom qo'shmang.
- Foydalanuvchi premium bo'lsa: ${isPremium ? "ha, barcha qismlar ochiq" : "yo'q, faqat bepul qismlar ochiq"}.
- Premium narxlari: ${PLANS.map((p) => `${p.name}: ${p.stars} yulduz / ${p.days} kun`).join("; ")}.
- Hech qanday havola yoki kod yozmang.

Katalog:
${catalog}`;

  const messages = [
    { role: "system", content: system },
    ...(Array.isArray(history) ? history.slice(-6) : []).filter(
      (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    ),
    { role: "user", content: String(message).slice(0, 1000) },
  ];

  const res = await fetch(`${AI_BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${AI_KEY}` },
    body: JSON.stringify({ model: AI_MODEL, messages, temperature: 0.4, max_tokens: 500 }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`AI ${res.status}`);
  const data = await res.json();
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("AI empty");
  return reply;
}

export async function assistantReply({ message, history, isPremium }) {
  const picked = rankTitles(message).slice(0, 3);
  const cards = picked.map(cardOf);

  if (AI_KEY) {
    try {
      const reply = await llmReply(message, history, isPremium);
      return { reply, titles: cards, provider: "ai" };
    } catch (err) {
      console.warn("AI fallback:", err.message);
    }
  }

  const fallback = heuristicReply(message);
  return { ...fallback, provider: "local" };
}
