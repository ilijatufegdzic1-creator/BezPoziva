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

/** Longest note the salon can keep on a client. */
export const MAX_CLIENT_NOTE = 600;
