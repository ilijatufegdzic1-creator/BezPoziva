import type { Currency, Service, ServiceCategory } from "@/lib/booking";

/** What the admin calls services that belong to no type. */
export const NO_CATEGORY_LABEL = "Bez tipa";

export type ServiceGroup = {
  /** The category id, or "" for the services without a type. */
  key: string;
  category: ServiceCategory | null;
  name: string;
  services: Service[];
};

/**
 * Services under their type, in the types' order. A type with no services
 * stays, so one can be added to it; services of no (or of a deleted) type come
 * last, and only when there are any.
 */
export const groupServices = (
  services: Service[],
  categories: ServiceCategory[],
): ServiceGroup[] => {
  const known = new Set(categories.map((item) => item.name));
  const groups: ServiceGroup[] = categories.map((category) => ({
    key: category.id,
    category,
    name: category.name,
    services: services.filter((item) => item.category === category.name),
  }));
  const rest = services.filter((item) => !known.has(item.category));
  if (rest.length > 0 || groups.length === 0) {
    groups.push({
      key: "",
      category: null,
      name: NO_CATEGORY_LABEL,
      services: rest,
    });
  }
  return groups;
};

const searchKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** "sisanje" finds "Šišanje": letters match whatever their diacritics. */
export const matchesSearch = (name: string, query: string) => {
  const needle = searchKey(query);
  return needle === "" || searchKey(name).includes(needle);
};

/** The item at `index` moved one place up (-1) or down (+1); unchanged at an edge. */
export const moveItem = <T>(list: T[], index: number, delta: -1 | 1): T[] => {
  const target = index + delta;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list;
  }
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

/**
 * The number in an amount a salon typed: "1800", "1.800", "1 800", "12,50".
 * Null when it is not a plain number ("od 2.000", "po dogovoru"), so such a
 * price is left alone instead of being turned into something else.
 */
export const parsePlainAmount = (amount: string): number | null => {
  const compact = amount.replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(compact)) {
    return Number(compact.replace(/\./g, "").replace(",", "."));
  }
  if (/^\d+([.,]\d{1,2})?$/.test(compact)) {
    return Number(compact.replace(",", "."));
  }
  return null;
};

const usesThousandsDot = (amount: string) =>
  /^\d{1,3}(\.\d{3})+/.test(amount.replace(/\s/g, ""));

/** A number written the way the amount it replaces was: with or without dots. */
const formatLike = (original: string, value: number) => {
  const whole = Math.trunc(value);
  const cents = Math.round((value - whole) * 100);
  const digits = usesThousandsDot(original)
    ? String(whole).replace(/\B(?=(\d{3})+$)/g, ".")
    : String(whole);
  return cents > 0 ? `${digits},${String(cents).padStart(2, "0")}` : digits;
};

/** Dinars have no smaller unit in a price list; euros keep their cents. */
const roundToUnit = (value: number, currency: Currency) =>
  currency === "RSD" ? Math.round(value) : Math.round(value * 100) / 100;

/** The amount raised by `percent`, or null when it is not a plain number. */
export const raiseAmount = (
  amount: string,
  percent: number,
  currency: Currency,
): string | null => {
  const value = parsePlainAmount(amount);
  if (value === null) return null;
  return formatLike(amount, roundToUnit(value * (1 + percent / 100), currency));
};

/** Rounded to a price that looks set on purpose: 100 dinars, or a whole euro. */
export const roundAmount = (
  amount: string,
  currency: Currency,
): string | null => {
  const value = parsePlainAmount(amount);
  if (value === null) return null;
  const step = currency === "RSD" ? 100 : 1;
  // A price never rounds down to nothing.
  return formatLike(amount, Math.max(step, Math.round(value / step) * step));
};

/** Serbian plural: 1 cena, 2 cene, 5 cena, 21 cena, 22 cene. */
export const countWord = (
  count: number,
  one: string,
  few: string,
  many: string,
) => {
  const last = count % 10;
  const teen = count % 100 >= 11 && count % 100 <= 14;
  if (last === 1 && !teen) return one;
  if (last >= 2 && last <= 4 && !teen) return few;
  return many;
};
