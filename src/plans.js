export const PLANS = [
  {
    id: "month",
    name: "Oylik Premium",
    days: 30,
    stars: 250,
    badge: "Ommabop",
    description: "Barcha anime, kino va seriallar — 30 kun",
    perks: [
      "Barcha kontent cheklovsiz",
      "Full HD sifat",
      "Reklamasiz",
      "Yangi qismlar birinchi bo'lib",
    ],
  },
  {
    id: "quarter",
    name: "3 oylik Premium",
    days: 90,
    stars: 650,
    badge: "Tejamkor",
    description: "3 oyga 30% arzonroq",
    perks: ["Oylikka nisbatan 30% tejash", "Barcha imkoniyatlar", "Offline ro'yxat"],
  },
  {
    id: "year",
    name: "Yillik Premium",
    days: 365,
    stars: 2200,
    badge: "Eng foydali",
    description: "Bir yilga cheksiz tomosha",
    perks: ["Eng past oylik narx", "Barcha imkoniyatlar", "Yangi relizlar ustuvorligi"],
  },
];

export const DAY_MS = 24 * 60 * 60 * 1000;

export function getPlan(id) {
  return PLANS.find((p) => p.id === id) || null;
}
