import { describe, expect, it } from "vitest";
import type { Service, ServiceCategory } from "@/lib/booking";
import {
  NO_CATEGORY_LABEL,
  countWord,
  groupServices,
  matchesSearch,
  moveItem,
  parsePlainAmount,
  raiseAmount,
  roundAmount,
} from "@/lib/service-list";

const service = (id: string, category = ""): Service => ({
  id,
  name: id,
  duration: 30,
  price: "1000 RSD",
  sortOrder: 0,
  category,
  details: "",
});

const category = (id: string, name: string): ServiceCategory => ({
  id,
  name,
  sortOrder: 0,
});

describe("groupServices", () => {
  const categories = [category("c1", "Kosa"), category("c2", "Nokti")];

  it("puts services under their type, in the types' order", () => {
    const groups = groupServices(
      [service("gel", "Nokti"), service("fen", "Kosa"), service("farba", "Kosa")],
      categories,
    );
    expect(groups.map((group) => group.name)).toEqual(["Kosa", "Nokti"]);
    expect(groups[0].services.map((item) => item.id)).toEqual(["fen", "farba"]);
    expect(groups[1].services.map((item) => item.id)).toEqual(["gel"]);
  });

  it("keeps a type that has no services yet", () => {
    const groups = groupServices([service("fen", "Kosa")], categories);
    expect(groups.map((group) => group.services.length)).toEqual([1, 0]);
  });

  it("gathers services of no type, or of a deleted one, at the end", () => {
    const groups = groupServices(
      [service("masaza"), service("fen", "Kosa"), service("stari", "Obrisan")],
      categories,
    );
    const last = groups.at(-1)!;
    expect(last.category).toBeNull();
    expect(last.name).toBe(NO_CATEGORY_LABEL);
    expect(last.services.map((item) => item.id)).toEqual(["masaza", "stari"]);
  });

  it("is one plain list when the salon has no types", () => {
    const groups = groupServices([service("a"), service("b")], []);
    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBeNull();
    expect(groups[0].services).toHaveLength(2);
  });
});

describe("matchesSearch", () => {
  it("ignores case and diacritics", () => {
    expect(matchesSearch("Šišanje i feniranje", "sisanje")).toBe(true);
    expect(matchesSearch("Oblikovanje obrva", "OBRV")).toBe(true);
    expect(matchesSearch("Đon masaža", "djon")).toBe(true);
    expect(matchesSearch("Manikir", "pedikir")).toBe(false);
  });

  it("matches everything for an empty query", () => {
    expect(matchesSearch("Manikir", "  ")).toBe(true);
  });
});

describe("moveItem", () => {
  it("swaps with the neighbour", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("leaves the list alone at an edge", () => {
    const list = ["a", "b"];
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 1, 1)).toBe(list);
  });
});

describe("parsePlainAmount", () => {
  it("reads the ways a price is typed", () => {
    expect(parsePlainAmount("1800")).toBe(1800);
    expect(parsePlainAmount("1.800")).toBe(1800);
    expect(parsePlainAmount("1 800")).toBe(1800);
    expect(parsePlainAmount("12,50")).toBe(12.5);
    expect(parsePlainAmount("12.5")).toBe(12.5);
    expect(parsePlainAmount("1.250,50")).toBe(1250.5);
  });

  it("refuses what is not a plain number", () => {
    expect(parsePlainAmount("od 2.000")).toBeNull();
    expect(parsePlainAmount("po dogovoru")).toBeNull();
    expect(parsePlainAmount("")).toBeNull();
    expect(parsePlainAmount("1500-2000")).toBeNull();
  });
});

describe("raiseAmount", () => {
  it("raises and keeps the way the amount was written", () => {
    expect(raiseAmount("2.200", 10, "RSD")).toBe("2.420");
    expect(raiseAmount("2200", 10, "RSD")).toBe("2420");
    expect(raiseAmount("950", 10, "RSD")).toBe("1045");
  });

  it("rounds dinars to a whole number and keeps cents in euros", () => {
    expect(raiseAmount("1255", 10, "RSD")).toBe("1381");
    expect(raiseAmount("12,50", 10, "EUR")).toBe("13,75");
    expect(raiseAmount("20", 10, "EUR")).toBe("22");
  });

  it("leaves a price that is not a number alone", () => {
    expect(raiseAmount("od 2.000", 10, "RSD")).toBeNull();
  });
});

describe("roundAmount", () => {
  it("rounds dinars to a hundred and euros to one", () => {
    expect(roundAmount("2.420", "RSD")).toBe("2.400");
    expect(roundAmount("1381", "RSD")).toBe("1400");
    expect(roundAmount("13,75", "EUR")).toBe("14");
  });

  it("never rounds a price down to nothing", () => {
    expect(roundAmount("40", "RSD")).toBe("100");
    expect(roundAmount("0,40", "EUR")).toBe("1");
  });

  it("leaves a price that is not a number alone", () => {
    expect(roundAmount("po dogovoru", "RSD")).toBeNull();
  });
});

describe("countWord", () => {
  it("follows the Serbian plural", () => {
    const word = (count: number) => countWord(count, "cena", "cene", "cena!");
    expect(word(1)).toBe("cena");
    expect(word(3)).toBe("cene");
    expect(word(5)).toBe("cena!");
    expect(word(11)).toBe("cena!");
    expect(word(21)).toBe("cena");
    expect(word(22)).toBe("cene");
  });
});
