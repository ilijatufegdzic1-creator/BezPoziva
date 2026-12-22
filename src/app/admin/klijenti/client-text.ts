/** Serbian plural: 1 dan, 2 dana, 5 dana; 21 dan. */
export const plural = (n: number, one: string, few: string, many: string) => {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
};

export const daysWord = (n: number) => plural(n, "dan", "dana", "dana");

/** "danas", "juče", "pre 5 dana". */
export const agoLabel = (days: number) => {
  if (days <= 0) return "danas";
  if (days === 1) return "juče";
  return `pre ${days} ${daysWord(days)}`;
};

/** "6 rezervacija · 3 dolaska · 0 propuštenih". */
export const visitsLine = (item: {
  reserved: number;
  showedUp: number;
  noShow: number;
}) =>
  [
    `${item.reserved} ${plural(item.reserved, "rezervacija", "rezervacije", "rezervacija")}`,
    `${item.showedUp} ${plural(item.showedUp, "dolazak", "dolaska", "dolazaka")}`,
    `${item.noShow} ${plural(item.noShow, "propušten", "propuštena", "propuštenih")}`,
  ].join(" · ");

/** Longest note the salon can keep on a client. */
export const MAX_CLIENT_NOTE = 600;
