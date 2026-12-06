const tg = window.Telegram?.WebApp;
const state = {
  session: null,
  screen: "home",
  filter: "all",
  query: "",
  openTitle: null,
  selectedPlan: "month",
  demoPlan: "month",
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const setLock = (on) => {
  document.documentElement.classList.toggle("no-scroll", on);
  document.body.classList.toggle("no-scroll", on);
};

const icons = {
  play: '<svg viewBox="0 0 24 24" width="17" height="17"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  lock: "🔒",
  chevron: "›",
};

async function api(path, body = {}) {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": tg?.initData || "",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data.error || `HTTP ${res.status}`) + (data.reason ? ": " + data.reason : ""));
    if (data.debug) console.warn("initData debug:", data.debug);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2400);
  tg?.HapticFeedback?.impactOccurred("light");
}

/* ---------------- Rendering ---------------- */

function posterCard(item, kind = "card") {
  const locked = item.episodes.every((e) => e.locked);
  return `
    <button class="${kind}" data-title="${esc(item.id)}">
      <div class="poster" style="--from:${esc(item.poster.from)};--to:${esc(item.poster.to)}">
        <span class="glyph">${item.poster.glyph || "🎬"}</span>
        <span class="rating">★ ${Number(item.rating).toFixed(1)}</span>
        ${locked ? `<span class="lock">★ PREMIUM</span>` : ""}
        ${item.episodes.length > 1 ? `<span class="ep-count">${item.episodes.length} qism</span>` : ""}
      </div>
      <p class="card-title">${esc(item.title)}</p>
      <p class="card-sub">${item.year} · ${typeName(item.type)}</p>
    </button>`;
}

function typeName(type) {
  return { anime: "Anime", kino: "Kino", serial: "Serial" }[type] || "Kino";
}

function featuredHero(item) {
  return `
    <div class="hero">
      <div class="hero-fallback" style="background:linear-gradient(150deg,${esc(item.poster.from)},${esc(item.poster.to)})"></div>
      <img class="hero-bg" src="/img/${esc(item.id)}.jpg" alt="" onerror="this.remove()" />
      <div class="hero-shade"></div>
      <div class="hero-content">
        <div class="hero-tags">
          <span class="tag premium">★ Premium</span>
          <span class="tag">${item.year}</span>
          <span class="tag">${esc(item.age)}</span>
          <span class="tag">★ ${Number(item.rating).toFixed(1)}</span>
        </div>
        <h1>${esc(item.title)}</h1>
        <p>${esc(item.slogan || item.description)}</p>
        <div class="hero-actions">
          <button class="cta" data-play="${esc(item.id)}" data-episode="${esc(item.episodes[0]?.id || "")}">
            ${icons.play} Tomosha qilish
          </button>
          <button class="ghost" data-title="${esc(item.id)}">Batafsil</button>
        </div>
      </div>
    </div>`;
}

function rowSection(title, items, sub) {
  if (!items.length) return "";
  return `
    <div class="section-head"><h2>${esc(title)}</h2>${sub ? `<span>${esc(sub)}</span>` : ""}</div>
    <div class="row-scroll">${items.map((i) => posterCard(i)).join("")}</div>`;
}

function renderHome() {
  const { catalog, continueWatching } = state.session;
  const featured = catalog.filter((c) => c.featured);
  const heroItem = featured[0] || catalog[0];

  const continueItems = (continueWatching || [])
    .map((c) => catalog.find((x) => x.id === c.titleId))
    .filter(Boolean)
    .slice(0, 6);

  const trending = [...catalog].sort((a, b) => b.rating - a.rating).slice(0, 6);

  $("#screen-home").innerHTML = `
    ${catalog.length ? `
      ${heroItem ? featuredHero(heroItem) : ""}
      ${rowSection("Davom etish", continueItems)}
      ${rowSection("Trendda", trending)}
      ${rowSection("Anime", catalog.filter((c) => c.type === "anime"), "Yapon uslubi")}
      ${rowSection("Kino", catalog.filter((c) => c.type === "kino"))}
      ${rowSection("Seriallar", catalog.filter((c) => c.type === "serial"))}
    ` : `<div class="empty">Katalog hozircha bo'sh.<br />Admin panel → Kontent orqali yangi kontent qo'shing.</div>`}
    <p class="footnote">Barcha kontent litsenziyalangan demo materiallardan iborat. O'z katalog va CDN manzillaringizni qo'shib almashtiring.</p>
  `;
}

function renderSearchFilters() {
  const cats = state.session.categories;
  $("#search-filters").innerHTML = cats
    .map((c) => `<button class="chip ${state.filter === c.id ? "active" : ""}" data-filter="${esc(c.id)}">${esc(c.name)}</button>`)
    .join("");
}

function renderSearch() {
  renderSearchFilters();
  const q = state.query.trim().toLowerCase();
  let items = state.session.catalog;
  if (state.filter !== "all") items = items.filter((i) => i.type === state.filter);
  if (q) {
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        (i.original || "").toLowerCase().includes(q) ||
        i.genres.some((g) => g.toLowerCase().includes(q))
    );
  }
  $("#search-results").innerHTML = items.length
    ? `<div class="grid">${items.map((i) => posterCard(i)).join("")}</div>`
    : `<div class="empty">Hech narsa topilmadi.<br />Boshqa nom yoki janr bilan urinib ko'ring.</div>`;
}

function renderPremium() {
  const { plans, subscription, demo } = state.session;
  const active = subscription.active;

  $("#screen-premium").innerHTML = `
    <div class="premium-hero">
      <div class="crown">★</div>
      <h1>AniKino Premium</h1>
      <p>Barcha anime, kino va seriallar — reklamasiz, Full HD sifatda. Har oy Telegram Stars bilan to'lang, xohlasangiz bir bosishda bekor qiling.</p>
    </div>
    <div class="status-card">
      <span class="status-dot ${active ? "on" : ""}"></span>
      <div>
        <strong>${active ? "Obuna faol" : "Obuna faol emas"}</strong>
        <span>${
          active
            ? `${planName(subscription.plan)} · ${subscription.daysLeft} kun qoldi`
            : "Bepul qismlar hamma uchun ochiq"
        }</span>
      </div>
    </div>
    <div class="section-head"><h2>Tariflar</h2><span>Stars bilan to'lov</span></div>
    ${plans
      .map(
        (p) => `
      <button class="plan-card ${state.demoPlan === p.id ? "selected" : ""}" data-plan="${esc(p.id)}">
        <div>
          ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ""}
          <h3>${esc(p.name)}</h3>
          <div class="plan-meta">${esc(p.description)}</div>
        </div>
        <div class="plan-price">
          <strong>${p.stars} ⭐</strong>
          <span>${p.days > 30 ? `${Math.round(p.stars / (p.days / 30))} ⭐ / oy` : "1 oy"}</span>
        </div>
      </button>`
      )
      .join("")}
    <ul class="perks">
      ${(plans[0].perks || []).map((p) => `<li><b>✓</b> ${esc(p)}</li>`).join("")}
      <li><b>✓</b> Obuna avtomatik yangilanmaydi — o'zingiz uzaytirasiz</li>
      <li><b>✓</b> Telegram Stars orqali xavfsiz to'lov</li>
    </ul>
    <div style="padding:0 16px 8px">
      <button class="cta wide" id="checkout-btn">${icons.play} ${active ? "Obunani uzaytirish" : "Tarifni sotib olish"}</button>
    </div>
    <p class="footnote">${
      demo
        ? "Demo rejim: bot tokeni qo'shilmagani uchun to'lov simulyatsiya qilinadi va tarif darhol faollashadi."
        : "To'lov Telegram Stars orqali amalga oshiriladi. To'lov tasdiqlangach obuna darhol faollashadi."
    }</p>
  `;
}

function planName(id) {
  if (id === "trial") return "Bepul sinov";
  return state.session.plans.find((p) => p.id === id)?.name || id || "Premium";
}

function renderProfile() {
  const { user, subscription, continueWatching } = state.session;
  const initials = (user.firstName || "A").slice(0, 1).toUpperCase();
  const history = (continueWatching || [])
    .map((c) => state.session.catalog.find((x) => x.id === c.titleId))
    .filter(Boolean);

  $("#screen-profile").innerHTML = `
    <div class="profile-head">
      <div class="avatar">${esc(initials)}</div>
      <div>
        <h2>${esc(user.firstName || "Foydalanuvchi")}</h2>
        <p>${user.username ? "@" + esc(user.username) : "Telegram foydalanuvchisi"}</p>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat"><strong>${subscription.active ? subscription.daysLeft : 0}</strong><span>qolgan kun</span></div>
      <div class="stat"><strong>${subscription.active ? "Premium" : "Bepul"}</strong><span>tarif</span></div>
      <div class="stat"><strong>${history.length}</strong><span>ko'rilgan</span></div>
    </div>
    <div class="profile-actions">
      <button class="list-item" id="profile-premium">★ &nbsp;Premium tariflar va to'lov <span style="margin-left:auto;color:#6f6a86">${icons.chevron}</span></button>
      ${
        history.length
          ? `<div class="list-item" style="display:block">
               <div style="font-size:12px;color:var(--muted);margin-bottom:8px">Ko'rish tarixi</div>
               ${history
                 .slice(0, 5)
                 .map(
                   (h) =>
                     `<button class="card" data-title="${esc(h.id)}" style="display:flex;align-items:center;gap:10px;width:100%;margin-bottom:8px">
                        <div class="poster" style="width:38px;height:54px;flex:none;border-radius:8px;--from:${esc(h.poster.from)};--to:${esc(h.poster.to)}">
                          <span class="glyph" style="font-size:16px">${h.poster.glyph || "🎬"}</span>
                        </div>
                        <div style="text-align:left"><div style="font-size:13px;font-weight:600">${esc(h.title)}</div>
                        <div style="font-size:11.5px;color:var(--muted)">${typeName(h.type)} · ${h.year}</div></div>
                      </button>`
                 )
                 .join("")}
             </div>`
          : ""
      }
      ${state.session.admin ? `<button class="list-item" data-admin="open">⚙️ &nbsp;Admin panel <span style="margin-left:auto;color:#6f6a86">${icons.chevron}</span></button>` : ""}
      <button class="list-item" id="profile-close">↩ &nbsp;Botga qaytish</button>
    </div>
    <p class="footnote">AniKino mini ilova · 1.0.0<br />To'lovlar Telegram Stars orqali. Savollar uchun botga /yordam yozing.</p>
  `;
}

/* ---------------- Screens ---------------- */

function showScreen(name) {
  state.screen = name;
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === `screen-${name}`));
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.screen === name));
  if (name === "search") renderSearch();
  if (name === "premium") renderPremium();
  if (name === "profile") renderProfile();
  if (name === "ai") renderAi();
  if (name === "admin") renderAdmin();
  requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  setLock(false);
  tg?.BackButton?.hide();
}

/* ---------------- Detail sheet ---------------- */

function openDetail(titleId) {
  const item = state.session.catalog.find((t) => t.id === titleId);
  if (!item) return;
  state.openTitle = item;

  $("#detail-title").textContent = item.title;
  $("#detail-original").textContent = item.original || "";
  $("#detail-desc").textContent = item.description;
  $("#detail-meta").innerHTML = [
    `<span class="tag">${item.year}</span>`,
    `<span class="tag">${esc(item.age)}</span>`,
    `<span class="tag">★ ${Number(item.rating).toFixed(1)}</span>`,
    `<span class="tag">${typeName(item.type)}</span>`,
    ...item.genres.map((g) => `<span class="tag">${esc(g)}</span>`),
  ].join("");

  const poster = $("#detail-poster");
  poster.style.setProperty("--from", item.poster.from);
  poster.style.setProperty("--to", item.poster.to);
  poster.textContent = item.poster.glyph || "🎬";

  const first = item.episodes[0];
  $("#detail-actions").innerHTML = first
    ? `
    <button class="cta" data-play="${esc(item.id)}" data-episode="${esc(first.id)}">
      ${icons.play} ${first.number > 0 ? "1-qismdan boshlash" : "Tomosha qilish"}
    </button>`
    : `<p class="empty" style="padding:0">Hali qism qo'shilmagan.<br />Admin panel → Kontent → Tahrir orqali video qo'shing.</p>`;

  $("#detail-episodes").innerHTML = `
    <div class="section-head" style="padding-left:0"><h2>Qismlar</h2><span>${item.episodes.length} ta</span></div>
    ${item.episodes.length
      ? `<div class="ep-list">
      ${item.episodes
        .map(
          (e) => `
        <button class="ep" data-play="${esc(item.id)}" data-episode="${esc(e.id)}">
          <span class="ep-num">${e.number}</span>
          <span class="ep-body">
            <strong>${esc(e.name)}</strong>
            <span>${esc(e.duration)}${e.locked ? " · Premium" : ""}</span>
          </span>
          <span class="ep-play">${e.locked ? icons.lock : icons.play}</span>
        </button>`
        )
        .join("")}
    </div>`
      : `<div class="empty">Bu kontentga hali qism qo'shilmagan.</div>`}`;

  $("#detail").classList.add("open");
  $("#detail").setAttribute("aria-hidden", "false");
  setLock(true);
  $(".sheet-body").scrollTop = 0;
  tg?.BackButton?.show();
  tg?.BackButton?.offClick?.(closeOverlays);
  tg?.BackButton?.onClick?.(closeOverlays);
}

function closeOverlays() {
  $("#detail").classList.remove("open");
  $("#player").classList.remove("open");
  $("#paywall").classList.remove("open");
  $("#detail").setAttribute("aria-hidden", "true");
  $("#player").setAttribute("aria-hidden", "true");
  $("#paywall").setAttribute("aria-hidden", "true");
  const video = $("#video");
  video.pause();
  video.removeAttribute("src");
  video.load();
  setLock(false);
  tg?.BackButton?.hide();
}

/* ---------------- Playback ---------------- */

async function playEpisode(titleId, episodeId) {
  if (!episodeId) return toast("Bu kontentga hali qism qo'shilmagan. Admin panel orqali qism qo'shing.");
  playEpisode._retried = false;
  try {
    const data = await api("/api/watch", { titleId, episodeId });
    const video = $("#video");
    $("#player-title").textContent = data.title;
    $("#player-episode").textContent = `${data.episode.name}`;
    $("#player").classList.add("open");
    $("#player").setAttribute("aria-hidden", "false");
    setLock(true);
    $("#player-spinner").classList.remove("hidden");

    video.src = data.url;
    video.play().catch(() => {});
    video.oncanplay = () => $("#player-spinner").classList.add("hidden");
    video.onloadeddata = () => $("#player-spinner").classList.add("hidden");
    // Keep history and "davom etish" fresh after a successful session.
    clearTimeout(playEpisode._refreshTimer);
    playEpisode._refreshTimer = setTimeout(() => {
      refreshSession().catch(() => {});
    }, 1800);

    video.onerror = () => {
      $("#player-spinner").classList.add("hidden");
      // Signed link may have expired — fetch a fresh one, then retry once.
      if (!playEpisode._retried) {
        playEpisode._retried = true;
        setTimeout(() => playEpisode(titleId, episodeId), 400);
        return;
      }
      playEpisode._retried = false;
      toast("Videoni yuklab bo'lmadi. Qayta urinib ko'ring.");
    };

    $("#player-next").innerHTML = data.upNext?.length
      ? data.upNext
          .map(
            (e) => `<button class="ep" data-play="${esc(titleId)}" data-episode="${esc(e.id)}" style="min-width:180px">
              <span class="ep-num">${e.number}</span>
              <span class="ep-body"><strong>${esc(e.name)}</strong><span>${e.locked ? "Premium" : "Keyingi"}</span></span>
              <span class="ep-play">${e.locked ? icons.lock : icons.play}</span>
            </button>`
          )
          .join("")
      : "";
  } catch (err) {
    $("#player").classList.remove("open");
    setLock(false);
    if (err.status === 402) openPaywall();
    else toast(err.message ? `Xatolik: ${err.message}` : "Xatolik yuz berdi. Qayta urinib ko'ring.");
  }
}

/* ---------------- Paywall & purchase ---------------- */

function openPaywall() {
  const plans = state.session.plans;
  $("#paywall-plans").innerHTML = plans
    .map(
      (p) => `
      <button class="plan-option ${state.selectedPlan === p.id ? "active" : ""}" data-select="${esc(p.id)}">
        <span><strong>${esc(p.name)}</strong><small>${esc(p.description)}</small></span>
        <span class="amount">${p.stars} ⭐</span>
      </button>`
    )
    .join("");
  const chosen = plans.find((p) => p.id === state.selectedPlan) || plans[0];
  $("#paywall-cta").textContent = `Sotib olish — ${chosen.stars} ⭐`;
  $("#paywall").classList.add("open");
  $("#paywall").setAttribute("aria-hidden", "false");
  setLock(true);
}

async function checkout(planId) {
  const plan = state.session.plans.find((p) => p.id === planId);
  if (!plan) return;
  try {
    const res = await api("/api/checkout", { planId });
    if (res.demo) {
      await api("/api/demo/activate", { planId });
      await refreshSession();
      closeOverlays();
      toast(`${plan.name} faollashtirildi (demo)`);
      return;
    }
    if (!tg?.openInvoice) {
      toast("To'lov faqat Telegram ilovasida ishlaydi.");
      return;
    }
    tg.openInvoice(res.invoiceLink, async (status) => {
      if (status === "paid") {
        await refreshSession();
        closeOverlays();
        toast("To'lov qabul qilindi. Premium faol! ★");
      } else if (status === "failed") {
        toast("To'lov amalga oshmadi.");
      }
    });
  } catch {
    toast("To'lovni boshlab bo'lmadi.");
  }
}

async function refreshSession() {
  state.session = await api("/api/session");
  renderHome();
  if (state.screen === "premium") renderPremium();
  if (state.screen === "profile") renderProfile();
  if (state.screen === "search") renderSearch();
}

/* ---------------- Events ---------------- */

document.addEventListener("click", async (e) => {
  const target = e.target.closest(
    "[data-title],[data-play],[data-close],[data-filter],[data-plan],[data-select],[data-screen],[data-admin],[data-ai],.tab,#btn-premium-top,#btn-search,#checkout-btn,#profile-premium,#profile-close,#player-close,#paywall-cta"
  );

  if (!target) return;
  if (target.dataset.admin !== undefined) return handleAdminAction(target);
  if (target.dataset.ai !== undefined) return handleAiAction(target);

  if (target.dataset.close) return closeOverlays();
  if (target.id === "player-close") return closeOverlays();

  if (target.dataset.screen) return showScreen(target.dataset.screen);
  if (target.id === "btn-search") return showScreen("search");
  if (target.id === "btn-premium-top" || target.id === "profile-premium") return showScreen("premium");

  if (target.dataset.title) {
    closeOverlays();
    return openDetail(target.dataset.title);
  }

  if (target.dataset.play) {
    return playEpisode(target.dataset.play, target.dataset.episode);
  }

  if (target.dataset.filter) {
    state.filter = target.dataset.filter;
    return renderSearch();
  }

  if (target.dataset.plan) {
    state.demoPlan = target.dataset.plan;
    return renderPremium();
  }

  if (target.dataset.select) {
    state.selectedPlan = target.dataset.select;
    return openPaywall();
  }

  if (target.id === "checkout-btn") return checkout(state.demoPlan);
  if (target.id === "paywall-cta") {
    state.demoPlan = state.selectedPlan;
    return checkout(state.selectedPlan);
  }
  if (target.id === "profile-close") return tg?.close?.() ?? toast("Bu tugma Telegram ichida ishlaydi");
});

$("#search-input")?.addEventListener("input", (e) => {
  state.query = e.target.value;
  renderSearch();
});

/* ---------------- Boot ---------------- */

async function boot() {
  try {
    tg?.ready?.();
    tg?.expand?.();
    tg?.setHeaderColor?.("#07070b");
    tg?.setBackgroundColor?.("#07070b");

    state.session = await api("/api/session");
    renderHome();
    showScreen("home");

    $("#ai-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      sendAi($("#ai-input")?.value);
    });

    document.addEventListener("input", (event) => {
      if (event.target.id !== "admin-user-search") return;
      adminState.query = event.target.value;
      clearTimeout(adminState.searchTimer);
      adminState.searchTimer = setTimeout(() => loadAdminUsers(), 350);
    });
  } catch (err) {
    $("#screen-home").innerHTML = `<div class="empty">Ilovani yuklab bo'lmadi.<br />${esc(err.message)}</div>`;
  }
}

boot();

/* ================= AI assistant ================= */

const aiState = { messages: [], busy: false };

const aiTitleCard = (t) => `
  <button class="ai-title" data-title="${esc(t.id)}">
    <div class="poster" style="--from:${esc(t.poster.from)};--to:${esc(t.poster.to)}">
      <span class="glyph">${t.poster.glyph || "🎬"}</span>
    </div>
    <strong>${esc(t.title)}</strong>
    <span>${t.year} · ★ ${Number(t.rating).toFixed(1)}</span>
  </button>`;

function renderAi() {
  const mode = $("#ai-mode");
  if (mode) mode.textContent = state.session?.ai ? "AI bilan suhbat" : "Lokal tavsiyalar (AI kaliti qo'shilmagan)";

  const box = $("#ai-messages");
  if (!box) return;

  const intro = `<div class="ai-bubble bot">Salom! Men AniKino yordamchisiman. Kayfiyat yoki janrni yozing — katalogdan mos anime, kino va serialni tavsiya qilaman. Premium tariflar haqida ham so'rashingiz mumkin.</div>`;

  box.innerHTML =
    (aiState.messages.length ? "" : intro) +
    aiState.messages
      .map((msg) => {
        if (msg.role === "user") return `<div class="ai-bubble user">${esc(msg.text)}</div>`;
        const cards = (msg.titles || []).map(aiTitleCard).join("");
        return `<div class="ai-bubble bot">${esc(msg.text)}${cards ? `<div class="ai-titles">${cards}</div>` : ""}</div>`;
      })
      .join("") +
    (aiState.busy ? `<div class="ai-bubble bot typing">Yozmoqda…</div>` : "");

  $("#ai-suggest").innerHTML = aiState.messages.length
    ? ""
    : ["Menga anime tavsiya qil", "Kechki kayfiyatga kino", "Premium nima beradi?"]
        .map((s) => `<button class="chip" data-ai="ask:${esc(s)}">${esc(s)}</button>`)
        .join("");

  box.scrollTop = box.scrollHeight;
}

async function sendAi(text) {
  const message = String(text || "").trim();
  if (!message || aiState.busy) return;

  const history = aiState.messages
    .slice(-6)
    .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));

  aiState.messages.push({ role: "user", text: message });
  aiState.busy = true;
  const input = $("#ai-input");
  if (input) input.value = "";
  renderAi();

  try {
    const data = await api("/api/ai/chat", { message, history });
    aiState.messages.push({ role: "assistant", text: data.reply, titles: data.titles || [] });
  } catch (err) {
    aiState.messages.push({
      role: "assistant",
      text:
        err.status === 429
          ? "Biroz sekinlashaylik — bir daqiqada 12 ta so'rov yuborish mumkin."
          : "AI hozir javob bera olmadi. Qayta urinib ko'ring.",
    });
  } finally {
    aiState.busy = false;
    renderAi();
  }
}

function handleAiAction(el) {
  const [action, ...rest] = String(el.dataset.ai || "").split(":");
  if (action === "ask") return sendAi(rest.join(":"));
  return undefined;
}

/* ================= Admin panel ================= */

const adminState = {
  tab: "stats",
  overview: null,
  payments: [],
  users: [],
  titles: null,
  query: "",
  editing: null,
  searchTimer: null,
};

const kpi = (value, label) => `<div class="admin-kpi"><strong>${esc(String(value))}</strong><span>${esc(label)}</span></div>`;

async function openAdmin() {
  if (!state.session?.admin) return toast("Admin huquqi yo'q");
  adminState.tab = "stats";
  showScreen("admin");
  renderAdmin();
  await loadAdminOverview();
}

async function loadAdminOverview() {
  try {
    const data = await api("/api/admin/overview");
    adminState.overview = data.overview;
    adminState.payments = data.payments || [];
    if (adminState.tab === "stats") renderAdmin();
  } catch {
    toast("Admin ma'lumotlari yuklanmadi");
  }
}

async function loadAdminUsers() {
  try {
    const data = await api("/api/admin/users", { query: adminState.query });
    adminState.users = data.users || [];
    if (adminState.tab === "users") renderAdmin();
  } catch {
    toast("Foydalanuvchilar yuklanmadi");
  }
}

async function loadAdminTitles() {
  try {
    const data = await api("/api/admin/titles");
    adminState.titles = data.titles || [];
    if (adminState.tab === "content") renderAdmin();
  } catch {
    toast("Kontent yuklanmadi");
  }
}

function renderAdmin() {
  const el = $("#screen-admin");
  if (!el) return;

  const tabs = [
    ["stats", "Statistika"],
    ["users", "Foydalanuvchilar"],
    ["content", "Kontent"],
  ];

  let body = `<div class="empty">Yuklanmoqda…</div>`;

  if (adminState.tab === "stats" && adminState.overview) {
    const o = adminState.overview;
    body = `
      <div class="admin-kpis">
        ${kpi(o.users, "foydalanuvchi")}
        ${kpi(o.active, "faol obuna")}
        ${kpi(o.payments, "to'lov")}
        ${kpi(o.stars, "yulduz")}
        ${kpi(o.views, "ko'rish")}
        ${kpi(`${o.titles} / ${o.episodes}`, "kontent / qism")}
      </div>
      <div class="section-head"><h2>So'nggi to'lovlar</h2><span>${adminState.payments.length} ta</span></div>
      <div class="admin-list">
        ${
          adminState.payments
            .map(
              (p) => `<div class="admin-row"><div class="grow"><strong>${esc(
                p.username ? "@" + p.username : "ID " + p.userId
              )}</strong><span>${esc(p.plan)} · ${p.stars} ⭐</span></div></div>`
            )
            .join("") || `<div class="empty">To'lovlar yo'q</div>`
        }
      </div>
      <div class="section-head"><h2>Eng ko'p ko'rilgan</h2></div>
      <div class="admin-list">
        ${
          (o.topTitles || [])
            .map((t) => {
              const title = state.session.catalog.find((c) => c.id === t.titleId);
              return `<div class="admin-row"><div class="grow"><strong>${esc(
                title ? title.title : t.titleId
              )}</strong><span>${t.views} ko'rish</span></div></div>`;
            })
            .join("") || `<div class="empty">Hali ko'rish yo'q</div>`
        }
      </div>`;
  }

  if (adminState.tab === "users") {
    body = `
      <div class="search-field" style="margin: 10px 16px">
        <input id="admin-user-search" placeholder="ID, @username yoki ism" value="${esc(adminState.query)}" autocomplete="off" />
      </div>
      <div class="admin-list">
        ${
          adminState.users
            .map(
              (u) => `<div class="admin-row">
                <div class="grow">
                  <strong>${esc(u.firstName || "Foydalanuvchi")}</strong>
                  <span>${u.username ? "@" + esc(u.username) : "ID " + u.id} · ${
                    u.premium ? `Premium · ${u.daysLeft} kun` : "Bepul"
                  }</span>
                </div>
                <div class="admin-actions">
                  <button class="mini-btn" data-admin="user:grant:${u.id}">Premium</button>
                  ${
                    u.premium
                      ? `<button class="mini-btn danger" data-admin="user:revoke:${u.id}">Bekor</button>`
                      : ""
                  }
                </div>
              </div>`
            )
            .join("") || `<div class="empty">Foydalanuvchilar topilmadi</div>`
        }
      </div>`;
  }

  if (adminState.tab === "content") {
    body = adminState.titles
      ? `<div style="padding: 10px 16px 2px">
           <button class="cta wide" data-admin="title:new">+ Yangi kontent</button>
         </div>
         <div class="admin-list">
         ${adminState.titles
           .map(
             (t) => `<div class="admin-row">
               <div class="grow">
                 <strong>${esc(t.title)}</strong>
                 <span>${esc(t.type)} · ${t.episodes.length} qism${t.hidden ? " · yashirin" : ""}${
                   t.featured ? " · tavsiya" : ""
                 }</span>
               </div>
               <div class="admin-actions">
                 <button class="mini-btn" data-admin="title:edit:${t.id}">Tahrir</button>
                 <button class="mini-btn danger" data-admin="title:delete:${t.id}">✕</button>
               </div>
             </div>`
           )
           .join("")}
         </div>`
      : `<div class="empty">Yuklanmoqda…</div>`;
  }

  el.innerHTML = `
    <div class="admin-head">
      <h1>Admin panel</h1>
      <p>Kontent, foydalanuvchilar va obunalarni boshqaring</p>
    </div>
    <div class="admin-tabs">
      ${tabs
        .map(
          ([id, name]) =>
            `<button class="chip ${adminState.tab === id ? "active" : ""}" data-admin="tab:${id}">${name}</button>`
        )
        .join("")}
      <button class="chip" data-admin="refresh">↻ Yangilash</button>
    </div>
    ${body}`;
}

async function handleAdminAction(el) {
  const [action, ...rest] = String(el.dataset.admin || "").split(":");
  const value = rest.join(":");

  if (action === "open") return openAdmin();
  if (action === "refresh") {
    await loadAdminOverview();
    if (adminState.tab === "users") await loadAdminUsers();
    if (adminState.tab === "content") await loadAdminTitles();
    return toast("Yangilandi");
  }
  if (action === "tab") {
    adminState.tab = value;
    renderAdmin();
    if (value === "users" && !adminState.users.length) loadAdminUsers();
    if (value === "content") loadAdminTitles();
    return undefined;
  }
  if (action === "user") {
    const [kind, userId] = [rest[0], rest[1]];
    try {
      const data = await api("/api/admin/user/subscription", {
        userId: Number(userId),
        planId: kind === "grant" ? "month" : null,
        query: adminState.query,
      });
      adminState.users = data.users || [];
      renderAdmin();
      await loadAdminOverview();
      await refreshSession();
      toast(kind === "grant" ? "Premium berildi (30 kun)" : "Obuna bekor qilindi");
    } catch {
      toast("Amal bajarilmadi");
    }
    return undefined;
  }
  if (action === "title") {
    const kind = rest[0];
    if (kind === "new") return openTitleForm(null);
    if (kind === "edit") return openTitleForm(rest[1]);
    if (kind === "delete") {
      if (!window.confirm("Kontentni o'chirishni tasdiqlaysizmi?")) return undefined;
      try {
        const data = await api("/api/admin/title/delete", { id: rest[1] });
        adminState.titles = data.titles;
        renderAdmin();
        await refreshSession();
        toast("Kontent o'chirildi");
      } catch {
        toast("O'chirilmadi");
      }
      return undefined;
    }
  }
  if (action === "ep") {
    if (rest[0] === "delete") {
      if (!window.confirm("Qismni o'chirishni tasdiqlaysizmi?")) return undefined;
      try {
        const data = await api("/api/admin/episode/delete", { id: rest[2] });
        adminState.titles = data.titles;
        adminState.editing = adminState.titles.find((t) => t.id === rest[1]) || null;
        renderAdminForm();
        await refreshSession();
        toast("Qism o'chirildi");
      } catch {
        toast("O'chirilmadi");
      }
      return undefined;
    }
  }
  if (action === "form") {
    if (rest[0] === "close") {
      $("#admin-modal").classList.remove("open");
      $("#admin-modal").setAttribute("aria-hidden", "true");
      document.body.classList.remove("form-open");
      adminState.editing = null;
      setLock(false);
    }
  }
  return undefined;
}

async function openTitleForm(id) {
  if (id && !adminState.titles) await loadAdminTitles();
  adminState.editing = id ? (adminState.titles || []).find((t) => t.id === id) || null : null;
  renderAdminForm();
  $("#admin-modal").classList.add("open");
  $("#admin-modal").setAttribute("aria-hidden", "false");
  document.body.classList.add("form-open");
  setLock(true);
  $("#admin-modal .modal-card").scrollTop = 0;
}

function renderAdminForm() {
  const card = $("#admin-form-card");
  if (!card) return;
  const t = adminState.editing;
  const poster = t?.poster || { from: "#7c3aed", to: "#db2777", glyph: "🎬" };

  card.innerHTML = `
    <form class="admin-form" id="admin-title-form">
      <div class="af-head">
        <h3>${t ? "Kontentni tahrirlash" : "Yangi kontent"}</h3>
        <button type="button" class="icon-btn" data-admin="form:close" aria-label="Yopish">✕</button>
      </div>
      <label>ID (URL) <input name="id" value="${esc(t?.id || "")}" ${t ? "readonly" : ""} placeholder="Bo'sh qoldirsangiz nomdan olinadi" /></label>
      <div class="form-row">
        <label>Tur
          <select name="type">
            <option value="anime" ${t?.type === "anime" ? "selected" : ""}>Anime</option>
            <option value="kino" ${t?.type === "kino" ? "selected" : ""}>Kino</option>
            <option value="serial" ${t?.type === "serial" ? "selected" : ""}>Serial</option>
          </select>
        </label>
        <label>Yil <input name="year" type="number" min="1950" max="2100" value="${t?.year || new Date().getFullYear()}" /></label>
        <label>Reyting <input name="rating" type="number" min="0" max="10" step="0.1" value="${t?.rating ?? 8}" /></label>
      </div>
      <label>Nom <input name="title" value="${esc(t?.title || "")}" required /></label>
      <label>Asl nom / shior <input name="original" value="${esc(t?.original || "")}" /></label>
      <div class="form-row">
        <label>Yosh chegarasi <input name="age" value="${esc(t?.age || "0+")}" /></label>
        <label>Janrlar (vergul bilan) <input name="genres" value="${esc((t?.genres || []).join(", "))}" /></label>
      </div>
      <div class="form-row">
        <label>Poster rang 1 <input name="posterFrom" type="color" value="${esc(poster.from)}" /></label>
        <label>Poster rang 2 <input name="posterTo" type="color" value="${esc(poster.to)}" /></label>
        <label>Belgi <input name="posterGlyph" value="${esc(poster.glyph || "🎬")}" maxlength="4" /></label>
      </div>
      <label>Shior <input name="slogan" value="${esc(t?.slogan || "")}" /></label>
      <label>Tavsif <textarea name="description">${esc(t?.description || "")}</textarea></label>
      <div class="check-row">
        <label><input name="featured" type="checkbox" ${t?.featured ? "checked" : ""} /> Tavsiya etilgan</label>
        <label><input name="hidden" type="checkbox" ${t?.hidden ? "checked" : ""} /> Yashirin</label>
      </div>
      <button type="submit" class="cta wide">Saqlash</button>
    </form>
    ${
      t
        ? `<div class="ep-manage">
            <h4>Qismlar (${t.episodes.length})</h4>
            ${!t.episodes.length ? `<p class="empty" style="padding:0 0 8px">Kontent saqlandi. Endi quyidagi formadan kamida bitta qism (video URL) qo'shing.</p>` : ""}
            ${t.episodes
              .map(
                (e) => `<div class="admin-row">
                  <div class="grow"><strong>${e.number}. ${esc(e.name)}</strong><span>${esc(
                    e.duration
                  )}${e.premium ? " · premium" : ""}</span></div>
                  <button class="mini-btn danger" data-admin="ep:delete:${t.id}:${e.id}">✕</button>
                </div>`
              )
              .join("")}
            <form class="admin-form" id="admin-episode-form" style="margin-top:8px">
              <div class="form-row">
                <label>Raqam <input name="number" type="number" min="0" value="${
                  (t.episodes.at(-1)?.number || 0) + 1
                }" /></label>
                <label>Nomi <input name="name" placeholder="1-qism" required /></label>
              </div>
              <label>Video URL (https) <input name="video" placeholder="https://cdn.example.com/ep1.mp4" required /></label>
              <div class="form-row">
                <label>Davomiyligi <input name="duration" placeholder="24 daq" /></label>
                <label class="check-row" style="align-self:end">Premium <input name="premium" type="checkbox" /></label>
              </div>
              <button type="submit" class="ghost wide">+ Qism qo'shish</button>
            </form>
          </div>`
        : ""
    }`;

  $("#admin-title-form")?.addEventListener("submit", onTitleFormSubmit);
  $("#admin-episode-form")?.addEventListener("submit", onEpisodeFormSubmit);
}

async function onTitleFormSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const body = {
    id: form.elements.id.value.trim(),
    type: form.elements.type.value,
    title: form.elements.title.value.trim(),
    original: form.elements.original.value.trim(),
    year: Number(form.elements.year.value),
    rating: Number(form.elements.rating.value),
    age: form.elements.age.value.trim(),
    genres: form.elements.genres.value,
    posterFrom: form.elements.posterFrom.value,
    posterTo: form.elements.posterTo.value,
    posterGlyph: form.elements.posterGlyph.value,
    slogan: form.elements.slogan.value.trim(),
    description: form.elements.description.value.trim(),
    featured: form.elements.featured.checked,
    hidden: form.elements.hidden.checked,
  };
  try {
    const data = await api("/api/admin/title/save", body);
    adminState.titles = data.titles;
    adminState.editing = data.title;
    renderAdminForm();
    await refreshSession();
    toast("Saqlandi");
  } catch (err) {
    toast(err.message || "Saqlanmadi");
  }
}

async function onEpisodeFormSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const title = adminState.editing;
  if (!title) return;
  try {
    const data = await api("/api/admin/episode/save", {
      titleId: title.id,
      number: Number(form.elements.number.value),
      name: form.elements.name.value.trim(),
      video: form.elements.video.value.trim(),
      duration: form.elements.duration.value.trim(),
      premium: form.elements.premium.checked,
    });
    adminState.titles = data.titles;
    adminState.editing = data.title;
    renderAdminForm();
    await refreshSession();
    toast("Qism qo'shildi");
  } catch (err) {
    toast(err.message || "Qism qo'shilmadi");
  }
}
