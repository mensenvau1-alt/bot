// Demo catalog. Replace the `video` URLs and posters with your own CDN files.
// Videos below are public sample clips (Blender open movies / Google sample bucket),
// so the app works out of the box. Only publish content you have rights to.
export const TITLES = [
  {
    id: "nurli-shahar",
    type: "anime",
    title: "Nurli Shahar",
    original: "Hikoyat: Bir qiz va uning orzulari",
    year: 2024,
    rating: 8.7,
    age: "12+",
    genres: ["Sarguzasht", "Drama"],
    poster: { from: "#7c3aed", to: "#db2777", glyph: "🌆" },
    slogan: "Har bir orzu bir chiroqdir.",
    description:
      "Kichkina qishloqdan chiqqan qiz katta shaharga keladi va u yerda o'zining nurini topishga harakat qiladi. Yo'lda u haqiqiy do'stlar va kutilmagan sinovlarga duch keladi.",
    featured: true,
    episodes: [
      { id: "ns1", number: 1, name: "Birinchi qadam", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: false, duration: "10 daq" },
      { id: "ns2", number: 2, name: "Shahar chiroqlari", video: 'https://media.w3.org/2010/05/sintel/trailer.mp4', premium: false, duration: "15 daq" },
      { id: "ns3", number: 3, name: "Yomg'ir kechasi", video: 'https://media.w3.org/2010/05/video/movie_300.mp4', premium: true, duration: "12 daq" },
    ],
  },
  {
    id: "sichqoncha",
    type: "anime",
    title: "Sichqoncha Sarguzashti",
    original: "Yumshoq qalb hikoyasi",
    year: 2023,
    rating: 8.1,
    age: "0+",
    genres: ["Komediya", "Oila"],
    poster: { from: "#f59e0b", to: "#ef4444", glyph: "🐭" },
    description:
      "Uy sichqonchasi bir kuni sehrli o'rmon eshigini topib qoladi. Endi u uyga qaytish uchun eng katta qo'rquvi bilan kurashishi kerak.",
    episodes: [
      { id: "ss1", number: 1, name: "Sirli eshik", video: 'https://media.w3.org/2010/05/bunny/trailer.mp4', premium: false, duration: "9 daq" },
      { id: "ss2", number: 2, name: "O'rmon yo'li", video: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4', premium: false, duration: "11 daq" },
    ],
  },
  {
    id: "yulduz-changchisi",
    type: "anime",
    title: "Yulduz Changchisi",
    original: "Koinot hayotasi",
    year: 2025,
    rating: 9.0,
    age: "12+",
    genres: ["Fantastika", "Sarguzasht"],
    poster: { from: "#0ea5e9", to: "#6366f1", glyph: "✨" },
    slogan: "Koinotning oxirida uy bor.",
    description:
      "Uch do'st yulduzlar changini yig'ish missiyasida kosmosga uchadi. Ammo missiya ortida butun galaktika taqdiri yashiringan bo'lib chiqadi.",
    featured: true,
    episodes: [
      { id: "yc1", number: 1, name: "Uchish", video: 'https://media.w3.org/2010/05/bunny/trailer.mp4', premium: false, duration: "14 daq" },
      { id: "yc2", number: 2, name: "Bo'sh orbital", video: 'https://media.w3.org/2010/05/video/movie_300.mp4', premium: true, duration: "18 daq" },
    ],
  },
  {
    id: "botir-qalpoq",
    type: "anime",
    title: "Botir Qalpoq",
    original: "Qahramonlik ertagi",
    year: 2024,
    rating: 8.4,
    age: "6+",
    genres: ["Jangari", "Ertak"],
    poster: { from: "#22c55e", to: "#0d9488", glyph: "🗡️" },
    description:
      "Sehrli qalpoq kiysa kuch oladigan sodda dehqon o'z qishlog'ini qorong'ulikdan himoya qiladi.",
    episodes: [
      { id: "bq1", number: 1, name: "Qalpoq sirri", video: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', premium: false, duration: "10 daq" },
      { id: "bq2", number: 2, name: "Qishloq yo'lida", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: true, duration: "13 daq" },
    ],
  },
  {
    id: "kecha-siri",
    type: "kino",
    title: "Kecha Siri",
    original: "Triller",
    year: 2025,
    rating: 8.9,
    age: "16+",
    genres: ["Triller", "Detektiv"],
    poster: { from: "#1e293b", to: "#7f1d1d", glyph: "🌘" },
    slogan: "Har bir soya o'z tarixini aytadi.",
    description:
      "Bir kechada butun shaharda elektr o'chadi. Ertalab telefonlar ishlamaydi, guvohlar esa bir xil narsani aytadi — hech narsa bo'lmagan.",
    featured: true,
    episodes: [
      { id: "ks0", number: 1, name: "Film", video: 'https://media.w3.org/2010/05/video/movie_300.mp4', premium: true, duration: "1 soat 34 daq" },
    ],
  },
  {
    id: "chol-orzusi",
    type: "kino",
    title: "Cho'l Orzusi",
    original: "Sayohat filmi",
    year: 2023,
    rating: 8.2,
    age: "12+",
    genres: ["Drama", "Sayohat"],
    poster: { from: "#f97316", to: "#b45309", glyph: "🏜️" },
    description:
      "Otaxon va o'g'il eski yuk mashinasida cho'l bo'ylab yo'lga chiqadi. Safari davomida ular bir-birlari haqida gapirishga majbur bo'lishadi.",
    episodes: [
      { id: "co0", number: 1, name: "Film", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: false, duration: "1 soat 41 daq" },
    ],
  },
  {
    id: "oxirgi-poyezd",
    type: "kino",
    title: "Oxirgi Poyezd",
    original: "Jangovor ekshn",
    year: 2024,
    rating: 7.9,
    age: "18+",
    genres: ["Ekshn", "Triller"],
    poster: { from: "#3f3f46", to: "#0f172a", glyph: "🚂" },
    description:
      "Qorli tun. Bo'sh ko'ringan poyezdda navbatchi ish boshlaydi, lekin vagonlarning birida kimdir yashiringan.",
    episodes: [
      { id: "op0", number: 1, name: "Film", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: true, duration: "1 soat 52 daq" },
    ],
  },
  {
    id: "temir-qala",
    type: "kino",
    title: "Temir Qal'a",
    original: "Tarixiy drama",
    year: 2022,
    rating: 8.5,
    age: "16+",
    genres: ["Tarixiy", "Drama"],
    poster: { from: "#0e7490", to: "#1e1b4b", glyph: "🏰" },
    description:
      "Qadimiy qal'ani himoya qilgan ustalar avlodi o'z sonining oxirgi vakiliga aylanadi.",
    episodes: [
      { id: "tq0", number: 1, name: "Film", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: true, duration: "2 soat 08 daq" },
    ],
  },
  {
    id: "qoshni-xonadon",
    type: "serial",
    title: "Qo'shni Xonadon",
    original: "Komediya serial",
    year: 2025,
    rating: 8.6,
    age: "12+",
    genres: ["Komediya", "Hayotiy"],
    poster: { from: "#e11d48", to: "#7c2d12", glyph: "🏢" },
    slogan: "Bir bino, yigirma xarakter.",
    description:
      "Bitta ko'p qavatli uyda yashovchi qo'shnilarning kundalik sarguzashtlari: ijara, to'y, remont va cheksiz mish-mishlar.",
    featured: true,
    episodes: [
      { id: "qx1", number: 1, name: "Yangi qo'shni", video: 'https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_1MB.mp4', premium: false, duration: "24 daq" },
      { id: "qx2", number: 2, name: "Remont", video: 'https://media.w3.org/2010/05/bunny/trailer.mp4', premium: false, duration: "26 daq" },
      { id: "qx3", number: 3, name: "To'yga taklif", video: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4', premium: true, duration: "23 daq" },
      { id: "qx4", number: 4, name: "Qor yog'di", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: true, duration: "25 daq" },
    ],
  },
  {
    id: "ishq-va-shahar",
    type: "serial",
    title: "Ishq Va Shahar",
    original: "Melodrama",
    year: 2024,
    rating: 8.3,
    age: "12+",
    genres: ["Melodrama", "Romantika"],
    poster: { from: "#be185d", to: "#4c1d95", glyph: "🌹" },
    description:
      "Ikki notanish odam bir kuni poyezdda uchrashadi va shahar ularning hayotini butunlay o'zgartiradi.",
    episodes: [
      { id: "is1", number: 1, name: "Tanishuv", video: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', premium: false, duration: "28 daq" },
      { id: "is2", number: 2, name: "Yomg'irli kun", video: 'https://media.w3.org/2010/05/sintel/trailer.mp4', premium: true, duration: "27 daq" },
      { id: "is3", number: 3, name: "Qaytish", video: 'https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_1MB.mp4', premium: true, duration: "29 daq" },
    ],
  },
  {
    id: "sirdosh",
    type: "serial",
    title: "Sirdosh",
    original: "Kriminal serial",
    year: 2025,
    rating: 9.1,
    age: "18+",
    genres: ["Kriminal", "Detektiv"],
    poster: { from: "#166534", to: "#052e16", glyph: "🔍" },
    slogan: "Jim odam eng ko'p narsani biladi.",
    description:
      "Tergovchi har bir ishda bir xil imzo topadi: hech kim gapirmaydi. U esa jimlikni buzadigan odamni izlaydi.",
    episodes: [
      { id: "sd1", number: 1, name: "Birinchi guvoh", video: 'https://media.w3.org/2010/05/video/movie_300.mp4', premium: true, duration: "31 daq" },
      { id: "sd2", number: 2, name: "Jim xona", video: 'https://media.w3.org/2010/05/video/movie_300.mp4', premium: true, duration: "33 daq" },
    ],
  },
  {
    id: "yozgi-yomgir",
    type: "serial",
    title: "Yozgi Yomg'ir",
    original: "Yoshlar seriali",
    year: 2023,
    rating: 8.0,
    age: "6+",
    genres: ["Yoshlar", "Drama"],
    poster: { from: "#0891b2", to: "#155e75", glyph: "🌧️" },
    description:
      "Bir yozda, bir daryo bo'yida, to'rt do'st hayotining eng yorqin va eng qiyin kunlarini o'tkazadi.",
    episodes: [
      { id: "yy1", number: 1, name: "Yoz boshi", video: 'https://media.w3.org/2010/05/bunny/trailer.mp4', premium: false, duration: "22 daq" },
      { id: "yy2", number: 2, name: "Daryo bo'yida", video: 'https://download.blender.org/durian/trailer/sintel_trailer-720p.mp4', premium: true, duration: "21 daq" },
    ],
  },
];

export const CATEGORIES = [
  { id: "all", name: "Hammasi" },
  { id: "anime", name: "Anime" },
  { id: "kino", name: "Kino" },
  { id: "serial", name: "Seriallar" },
];

export function findTitle(id) {
  return TITLES.find((t) => t.id === id) || null;
}

export function findEpisodeById(episodeId) {
  for (const title of TITLES) {
    const episode = title.episodes.find((e) => e.id === episodeId);
    if (episode) return { title, episode };
  }
  return null;
}

export function findEpisode(titleId, episodeId) {
  const title = findTitle(titleId);
  if (!title) return null;
  const episode = title.episodes.find((e) => e.id === episodeId);
  return episode ? { title, episode } : null;
}

// Public shape sent to the client (no video URLs for locked content).
export function publicCatalog(isPremium) {
  return TITLES.map((t) => ({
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
    featured: Boolean(t.featured),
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
