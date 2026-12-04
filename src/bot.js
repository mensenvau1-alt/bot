import { Bot, InlineKeyboard } from "grammy";
import { PLANS, getPlan } from "./plans.js";
import { grantPlan, getSubscription, stats, touchUser } from "./db.js";
import { findTitle, saveTitle, saveEpisode } from "./content.js";

const BOT_TOKEN = process.env.BOT_TOKEN?.trim();

/** Never leak the bot token into logs (grammY puts it inside request URLs). */
export function sanitizeError(err) {
  const raw = err?.description || err?.message || String(err?.error?.message || err?.error || err || "unknown");
  return String(raw).replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot<redacted>");
}
const WEBAPP_URL = process.env.WEBAPP_URL?.trim();

export const bot = BOT_TOKEN ? new Bot(BOT_TOKEN) : null;

export function planKeyboard() {
  const kb = new InlineKeyboard();
  PLANS.forEach((plan, i) => {
    kb.text(`${plan.name} — ${plan.stars} ⭐`, `buy:${plan.id}`);
    if (i % 2 === 1) kb.row();
  });
  if (WEBAPP_URL) kb.row().webApp("🎬 Mini App'ni ochish", WEBAPP_URL);
  return kb;
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString("uz-UZ", { day: "2-digit", month: "long", year: "numeric" });
}

/** Creates a Telegram Stars invoice link (used by the Mini App). */
export async function createInvoiceLink(planId, userId) {
  const plan = getPlan(planId);
  if (!plan) throw new Error("Unknown plan");
  return bot.api.createInvoiceLink(
    plan.name,
    plan.description,
    `sub:${plan.id}:${userId}`,
    // Stars payments need an empty provider token
    "",
    "XTR",
    [{ label: plan.name, amount: plan.stars }]
  );
}

function startText(name) {
  return (
    `Salom, ${name}! 👋\n\n` +
    `*AniKino* — anime, kino va seriallar uchun Telegram mini ilova.\n\n` +
    `🎬 Katalogdan tanlang va telefonning o'zida tomosha qiling\n` +
    `⭐ Premium bilan barcha qismlar ochiladi\n` +
    `🎁 Yangi foydalanuvchilarga 3 kunlik bepul sinov\n\n` +
    `Pastdagi tugma orqali ilovani oching.`
  );
}

const ADMIN_SET = new Set(
  String(process.env.ADMIN_IDS || "")
    .split(",")
    .map((id) => Number(id.trim()))
    .filter(Boolean)
);

function isAdminUser(userId) {
  return ADMIN_SET.has(Number(userId));
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function parseCaption(caption) {
  const out = {};
  const lines = String(caption || "").split(/\r?\n/);
  const free = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z_]+)\s*[:=]\s*(.+)$/);
    if (m) {
      out[m[1].toLowerCase()] = m[2].trim();
    } else {
      free.push(line);
    }
  }
  return { fields: out, free };
}

function pick(fields, free, keys, fallback = "") {
  for (const k of keys) if (fields[k]) return fields[k];
  return free.length ? free.shift() : fallback;
}

async function ingestVideo(ctx) {
  const fromId = ctx.from?.id;
  if (!isAdminUser(fromId)) {
    await ctx.reply("⛔ Faqat adminlar video qo‘shishi mumkin. ADMIN_IDS ga Telegram ID qo‘shing.");
    return;
  }

  const video = ctx.message?.video || ctx.message?.document;
  if (!video?.file_id) {
    await ctx.reply("Video topilmadi.");
    return;
  }

  const caption = ctx.message?.caption || "";
  const { fields, free } = parseCaption(caption);

  let file;
  try {
    file = await ctx.api.getFile(video.file_id);
  } catch (err) {
    await ctx.reply("Fayl ma’lumotini olishda xatolik: " + (err?.message || err));
    return;
  }
  if (!file?.file_path) {
    await ctx.reply("Telegram fayl yo‘li topilmadi.");
    return;
  }
  const videoUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;

  const titleText = pick(fields, free, ["title", "nom", "name"], video.file_name || "Yangi kino");
  const type = (fields.type || fields.tur || "kino").toLowerCase();
  const allowedType = ["anime", "kino", "serial"].includes(type) ? type : "kino";
  const titleId = slugify(fields.id || titleText);
  if (!titleId) {
    await ctx.reply("Nomdan ID yaratib bo‘lmadi.");
    return;
  }

  const existing = findTitle(titleId);
  if (!existing) {
    const genres = (fields.genres || fields.janr || "")
      .split(",")
      .map((g) => g.trim())
      .filter(Boolean);
    try {
      saveTitle({
        id: titleId,
        type: allowedType,
        title: titleText,
        original: fields.original || fields.asl || null,
        year: fields.year || fields.yil || new Date().getFullYear(),
        rating: fields.rating || 0,
        age: fields.age || fields.yosh || "0+",
        genres,
        posterFrom: fields.posterfrom || fields.posterFrom || "#7c3aed",
        posterTo: fields.posterto || fields.posterTo || "#db2777",
        posterGlyph: fields.glyph || fields.belgi || "🎬",
        slogan: fields.slogan || null,
        description: fields.description || fields.tavsif || "",
        featured: fields.featured === "1" || fields.featured === "true",
        hidden: fields.hidden === "1" || fields.hidden === "true",
      });
    } catch (err) {
      await ctx.reply("Sarlavha saqlashda xatolik: " + (err?.message || err));
      return;
    }
  }

  const number = Number(fields.episode || fields.qism || fields.number || 1) || 1;
  const episodeName = fields.episodename || fields.qismnomi || fields.name || `${number}-qism`;
  const premium = fields.premium === "1" || fields.premium === "true" || fields.premium === "ha";
  const duration = fields.duration || fields.davomiylik || "";

  try {
    saveEpisode({
      titleId,
      id: fields.episodeid || `${titleId}-${number}`,
      number,
      name: episodeName,
      video: videoUrl,
      premium,
      duration,
    });
  } catch (err) {
    await ctx.reply("Qism saqlashda xatolik: " + (err?.message || err));
    return;
  }

  const appUrl = WEBAPP_URL ? `\nMini App: ${WEBAPP_URL}` : "";
  await ctx.reply(
    `✅ Saqlandi\n\n` +
      `Kontent: ${titleText} (${titleId})\n` +
      `Qism: ${number} — ${episodeName}${premium ? " (premium)" : ""}\n` +
      `Video: Telegram fayl${appUrl}`,
    { parse_mode: "Markdown" }
  );
}

export function attachHandlers(botInstance) {
  botInstance.use(async (ctx, next) => {
    if (ctx.from && !ctx.from.is_bot) touchUser(ctx.from);
    await next();
  });

  botInstance.command("start", async (ctx) => {
    const name = ctx.from?.first_name || "do'stim";
    const kb = new InlineKeyboard();
    if (WEBAPP_URL) kb.webApp("🎬 AniKino'ni ochish", WEBAPP_URL).row();
    kb.text("⭐ Premium tariflar", "plans");
    await ctx.reply(startText(name), { parse_mode: "Markdown", reply_markup: kb });
  });

  botInstance.command("premium", async (ctx) => {
    const sub = getSubscription(ctx.from.id);
    const status = sub.active
      ? `Sizda *${sub.plan}* tarifi faol — ${sub.daysLeft} kun qoldi (${formatDate(sub.expiresAt)} gacha).`
      : "Sizda hozircha faol premium yo'q. Bepul qismlar ochiq, qolganlari uchun tarif tanlang.";
    await ctx.reply(`${status}\n\nTarifni tanlang:`, {
      parse_mode: "Markdown",
      reply_markup: planKeyboard(),
    });
  });

  botInstance.command("holat", async (ctx) => {
    const sub = getSubscription(ctx.from.id);
    const text = sub.active
      ? `✅ Premium faol\nTarif: ${sub.plan}\nTugash sanasi: ${formatDate(sub.expiresAt)}\nQolgan kun: ${sub.daysLeft}`
      : "❌ Premium faol emas. /premium buyrug'i bilan tarif tanlang.";
    await ctx.reply(text);
  });

  botInstance.command("yordam", async (ctx) => {
    await ctx.reply(
      "Buyruqlar:\n/start — botni boshlash\n/premium — tariflar va to'lov\n/holat — obuna holati\n/yordam — yordam\n\n" +
        "To'lov Telegram Stars orqali amalga oshiriladi. Obuna avtomatik yangilanmaydi."
    );
  });

  botInstance.callbackQuery("plans", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("Tarifni tanlang:", { reply_markup: planKeyboard() });
  });

  botInstance.callbackQuery(/^buy:(.+)$/, async (ctx) => {
    const plan = getPlan(ctx.match[1]);
    if (!plan) return ctx.answerCallbackQuery({ text: "Tarif topilmadi", show_alert: true });
    await ctx.answerCallbackQuery();
    await ctx.replyWithInvoice(plan.name, plan.description, `sub:${plan.id}:${ctx.from.id}`, "", "XTR", [
      { label: plan.name, amount: plan.stars },
    ]);
  });

  botInstance.on("pre_checkout_query", async (ctx) => {
    await ctx.answerPreCheckoutQuery(true);
  });

  botInstance.on("message:successful_payment", async (ctx) => {
    const payment = ctx.message.successful_payment;
    const [, planId] = String(payment.invoice_payload).split(":");
    try {
      const sub = grantPlan(ctx.from.id, planId, payment.total_amount, payment.telegram_payment_charge_id);
      await ctx.reply(
        `🎉 To'lov qabul qilindi!\n\nTarif: *${planId}*\nAmal qiladi: ${formatDate(sub.expiresAt)}\n\n` +
          `Ilovani ochib tomosha qilishni boshlang.`,
        { parse_mode: "Markdown", reply_markup: WEBAPP_URL ? new InlineKeyboard().webApp("🎬 Ochish", WEBAPP_URL) : undefined }
      );
    } catch (err) {
      console.error("payment grant failed", err);
      await ctx.reply("To'lov qabul qilindi, lekin obunani faollashtirishda xatolik. Iltimos, qo'llab-quvvatlashga yozing.");
    }
  });

  botInstance.on("message:video", async (ctx) => {
    try {
      await ingestVideo(ctx);
    } catch (err) {
      console.error("ingest video failed", sanitizeError(err));
      await ctx.reply("Xatolik: " + sanitizeError(err));
    }
  });

  botInstance.on("message:document", async (ctx) => {
    const mime = String(ctx.message?.document?.mime_type || "");
    if (!mime.startsWith("video/")) return;
    try {
      await ingestVideo(ctx);
    } catch (err) {
      console.error("ingest document failed", sanitizeError(err));
      await ctx.reply("Xatolik: " + sanitizeError(err));
    }
  });

  botInstance.catch((err) => console.error("Bot error:", sanitizeError(err)));

  return botInstance;
}

export async function startBot() {
  if (!bot) {
    console.log("⚠️  BOT_TOKEN yo'q — bot ishga tushmadi, faqat veb-ilova (demo rejim).");
    return;
  }
  attachHandlers(bot);
  try {
    await bot.api.setMyCommands([
    { command: "start", description: "Botni boshlash" },
    { command: "premium", description: "Premium tariflar" },
    { command: "holat", description: "Obuna holati" },
      { command: "yordam", description: "Yordam" },
    ]);
  } catch (err) {
    console.warn("setMyCommands skipped:", sanitizeError(err));
  }
  if (WEBAPP_URL) {
    try {
      await bot.api.setChatMenuButton({
        menu_button: { type: "web_app", text: "AniKino", web_app: { url: WEBAPP_URL } },
      });
      console.log("✅ Menu button:", WEBAPP_URL);
    } catch (err) {
      console.warn("Menu button skipped:", sanitizeError(err));
    }
  }

  // Telegram API can be temporarily unreachable: retry instead of dying silently.
  for (let attempt = 1; ; attempt += 1) {
    try {
      await bot.start({
        drop_pending_updates: attempt === 1,
        onStart: (me) => console.log(`✅ Bot @${me.username} ishga tushdi (polling)`),
      });
      return;
    } catch (err) {
      console.error(`Bot polling failed (attempt ${attempt}):`, sanitizeError(err));
      await new Promise((resolve) => setTimeout(resolve, 10_000));
    }
  }
}
