# AniKino — Telegram bot + Mini App

Anime, kino va seriallar uchun Telegram mini ilova: katalog, ichki video pleer va
**Telegram Stars** orqali oylik premium obuna.

## Imkoniyatlar

- **Bot** (`grammY`): `/start`, `/premium`, `/holat`, `/yordam`, menyu tugmasi orqali Mini App.
- **Mini App**: bosh sahifa (hero + qatorlar), qidiruv, anime/kino/serial bo'limlari,
  detal oynasi, qismlar ro'yxati, to'liq ekranli video pleer, "davom etish" tarixi.
- **Obuna**: 3 tarif (oylik / 3 oylik / yillik), Telegram Stars bilan to'lov,
  3 kunlik bepul sinov, obuna avtomatik yangilanmaydi.
- **Premium gate**: yopiq qismlar serverda tekshiriladi — video havolasi faqat
  obunachilarga qaytariladi (`402 premium_required`).
- **Admin panel** (Mini App ichida): statistika, foydalanuvchilar va obunalar,
  kontent (anime/kino/serial) va qismlarni qo'shish, tahrirlash, o'chirish.
  `ADMIN_IDS` ga Telegram ID yoziladi; demo rejimda demo foydalanuvchi admin.
- **AI yordamchi**: katalog bo'yicha maslahat beradi va kartochkalar bilan tavsiya
  qiladi. `ZAI_API_KEY` bo'lsa OpenAI-mos LLM ishlaydi, bo'lmasa lokal (kalitsiz)
  rejim ishlaydi.

## Ishga tushirish

```bash
npm install
cp .env.example .env      # BOT_TOKEN va WEBAPP_URL ni to'ldiring
npm start
```

`.env` to'ldirilmasa ilova **demo rejimda** ishlaydi (token yo'q, to'lov simulyatsiya,
foydalanuvchi — demo). Bu rejimda interfeysni brauzerda ko'rish mumkin.

| O'zgaruvchi | Tavsif |
|---|---|
| `BOT_TOKEN` | @BotFather bergan token |
| `WEBAPP_URL` | Ilovaning public HTTPS manzili (BotFather'dagi Mini App URL bilan bir xil) |
| `PORT` | Server porti (default `3000`) |
| `TRIAL_DAYS` | Yangi foydalanuvchi uchun bepul kun (default `3`) |
| `DB_PATH` | SQLite fayli (default `data/app.db`) |
| `ADMIN_IDS` | Admin panelga kira oladigan Telegram ID lar (vergul bilan) |
| `ZAI_API_KEY` | AI yordamchi kaliti (OpenAI-mos). Bo'lmasa lokal rejim |
| `ZAI_API_BASE` | LLM API bazasi (default `https://api.z.ai/api/paas/v4`) |
| `AI_MODEL` | Model nomi (default `glm-4-flash`) |
| `DEMO_ACCESS` | `1` bo'lsa brauzer (Telegramsiz) demo sifatida kiradi. Faqat sinov uchun |

### Botni ulash

1. @BotFather → `/newbot` → token oling.
2. `/newapp` yoki Bot Settings → Menu Button orqali Mini App URL sifatida
   `https://sizning-domen.uz` ni kiriting (HTTPS majburiy).
3. Botni ishga tushiring: `WEBAPP_URL=... BOT_TOKEN=... npm start`.
   Menyu tugmasi avtomatik o'rnatiladi va bot long-polling bilan ishlaydi.

## To'lovlar (Telegram Stars)

- Tarif narxlari `src/plans.js` da (`stars` maydonida, 1 ⭐ = 1 birlik).
- Mini App: `POST /api/checkout` → `createInvoiceLink` → `tg.openInvoice`.
- Chat ichida: `/premium` → inline tugma → `replyWithInvoice`.
- `successful_payment` kelganda obuna `grantPlan()` bilan uzaytiriladi va
  `payments` jadvaliga yoziladi (Stars'da provider token kerak emas).

## API

| Yo'l | Metod | Tavsif |
|---|---|---|
| `/api/session` | POST | Foydalanuvchi, obuna, tariflar, katalog |
| `/api/catalog` | POST | Katalog (qulflangan qismlar belgilangan) |
| `/api/watch` | POST | Imzolangan stream havolasi (`402` — premium kerak) |
| `/api/stream/:episodeId` | GET | Video proksi (Range bilan, imzo va obuna tekshiriladi) |
| `/api/checkout` | POST | Stars invoice havolasi |
| `/api/profile` | POST | Profil va ko'rish tarixi |

Barcha so'rovlar `X-Telegram-Init-Data` sarlavhasi bilan HMAC-SHA256 orqali
tekshiriladi (Telegram WebApp `initData` imzosi, 24 soat amal qiladi).

## Admin panel

Profil → **Admin panel** (faqat `ADMIN_IDS` dagi foydalanuvchilar va demo foydalanuvchi).

- **Statistika**: foydalanuvchilar, faol obunalar, to'lovlar, yulduzlar, ko'rishlar,
  eng ko'p ko'rilgan kontent.
- **Foydalanuvchilar**: ID/@username bo'yicha qidirish, 30 kunlik premium berish
  yoki obunani bekor qilish.
- **Kontent**: yangi anime/kino/serial qo'shish, poster rangi va belgisi, janrlar,
  tavsiya/yashirin bayroqlari; qismlar (video URL, premium, davomiylik) boshqaruvi.

Yangi kontent **darhol** katalog va bosh sahifada ko'rinadi (baza: `titles`, `episodes`).
`src/catalog.js` endi faqat birinchi ishga tushirishdagi seed ma'lumot.

### Bot orqali video qo'shish (admin)

`ADMIN_IDS` dagi foydalanuvchi botga video (yoki video fayl) yuborsa, u avtomatik
baza ga saqlanadi. Caption'da ixtiyoriy maydonlar `kalit: qiymat` ko'rinishida:

```
Title: Film nomi
type: kino
year: 2024
genres: drama, action
episode: 1
episodeName: 1-qism
premium: ha
```

Caption bo'sh bo'lsa nom video fayl nomidan olinadi, tur default `kino`, qism `1`.
Video Telegram serveridan olinadi (`https://api.telegram.org/file/bot...`) va
proksi orqali strim qilinadi — token mijozga chiqmaydi.

## AI yordamchi

`POST /api/ai/chat` — serverda ishlaydi, kalit brauzerga chiqmaydi.
`ZAI_API_KEY` (yoki `AI_API_KEY`) bo'lsa OpenAI-mos `/chat/completions` chaqiriladi
(faqat katalog konteksti bilan). Kalit yo'q bo'lsa lokal reyting algoritmi javob
beradi, shuning uchun ilova kalitsiz ham ishlaydi. Bir foydalanuvchi uchun
daqiqasiga 12 so'rov chegarasi bor.

## Kontentni almashtirish

Kontent endi bazada: admin panel orqali qo'shing yoki `src/catalog.js` dagi
`TITLES` seedini to'ldirib bazani qayta yaratib oling (`data/app.db` ni o'chirib).
Video URL lar `http(s)` bo'lishi shart, hero rasmlar `public/img/<id>.jpg`.

Hozirgi demo videolar — Blender Foundation ochiq litsenziyali filmlari va Google
sample bucket. **Faqat huquqlaringiz bo'lgan kontentni joylashtiring.**

## Ma'lumotlar bazasi

`node:sqlite` (Node.js 22.5+). Jadvallar: `users`, `subscriptions`, `payments`, `views`.

## Railway'ga deploy (doimiy HTTPS URL)

Railway bepul `*.up.railway.app` domenini beradi va SQLite uchun volume saqlaydi.

1. **Loyihani yuklash** (git push shart emas, Railway CLI bilan):
   ```bash
   npm i -g @railway/cli
   railway login
   railway init          # yangi loyiha
   railway up            # kodni yuboradi va build qiladi
   ```
   Muqobil: GitHub repo'ni Railway'ga ulab, avtomatik deploy qilish.
2. **Volume** — service → *Variables* emas, **Volumes → Add Volume**, mount path: `/data`.
   Keyin `DB_PATH=/data/app.db` qo'yiladi (aks holda baza har deployda nolga tushadi).
3. **Variables** (service → Variables):

   | Kalit | Qiymat |
   |---|---|
   | `BOT_TOKEN` | BotFather tokeni |
   | `WEBAPP_URL` | `https://<service>.up.railway.app` (domen yaratilgandan keyin) |
   | `ADMIN_IDS` | Sizning Telegram ID |
   | `TRIAL_DAYS` | `3` |
   | `DB_PATH` | `/data/app.db` |
   | `ZAI_API_KEY` | ixtiyoriy (AI uchun) |

   `PORT` ni yozmang — Railway o'zi beradi, server uni o'qiydi.
   `DEMO_ACCESS` ni **yozmang** (productionda demo kirish yopiq bo'lishi kerak).
4. **Domen** — service → *Settings → Networking → Generate Domain* → chiqqan URL'ni `WEBAPP_URL` ga yozing va redeploy qiling. Shunda bot menyu tugmasi avtomatik o'rnatiladi.
5. BotFather'da: `/mybots` → bot → *Bot Settings → Menu Button* → o'sha URL (ixtiyoriy, chunki `setChatMenuButton` o'zi qo'yadi).

Tekshirish: `https://<service>.up.railway.app/api/health` → `{"ok":true,"bot":true}`.
