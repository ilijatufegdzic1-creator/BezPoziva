import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * The app, the salon sites and bezpoziva.rs all say „ti“. This reads every
 * text in the code and fails on a „Vi“ that slipped back in, so a visitor
 * never meets both on one screen. Words that only look like it („uplate“,
 * „pečate“) are not on the lists.
 */
const PRONOUNS = "vi|vas|vam|vama|vaš(?:a|e|u|eg|em|i|ih|im|oj|om)?";
const VERBS = [
  "ste|niste|biste|budite|možete|nemate|imate|želite|hoćete|nećete|ćete|morate|znate|vidite|radite",
  // Orders: „pokušajte“, „dodajte“, „sačekajte“…
  "[a-zčćšđž]{2,}jte",
  "(?:iza|oda)berite|(?:u|po)nesite|(?:u|na|za)?pišite|zakažite|otkažite|pozovite|pošaljite|obrišite|prevucite",
  "potvrdite|otvorite|proverite|popunite|zatražite|ocenite|javite|prijavite|ostavite|pomerite|promenite",
  "uključite|isključite|sačuvate|izaberete|upišete|zakažete|otkažete|pošaljete",
].join("|");
const FORMAL = new RegExp(`(?<![a-zčćšđž])(?:${PRONOUNS}|${VERBS})(?![a-zčćšđž])`, "giu");

/** Names of buttons in other people's apps stay as those apps write them. */
const NOT_OURS = ["Zatražite recenzije"];

const formalWords = (text: string) =>
  NOT_OURS.reduce((rest, name) => rest.replaceAll(name, ""), text).match(FORMAL) ?? [];

const SRC = join(process.cwd(), "src");

const sourceFiles = () =>
  readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name) && !name.endsWith("informal-address.test.ts"))
    .map((name) => join(SRC, name));

const textsIn = (path: string) => {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const texts: { line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node)
    ) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      texts.push({ line: line + 1, text: node.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return texts;
};

describe("informal address", () => {
  it("knows „Vi“ from words that only look like it", () => {
    expect(formalWords("Izaberite dan, potvrda Vam stiže na email.")).toEqual(["Izaberite", "Vam"]);
    expect(formalWords("Vaš termin")).toEqual(["Vaš"]);
    expect(formalWords("Izaberi dan. Datum uplate, 10 pečata, visibilityState")).toEqual([]);
  });

  it("every text in the code says „ti“", { timeout: 30_000 }, () => {
    const found = sourceFiles().flatMap((path) =>
      textsIn(path).flatMap(({ line, text }) => {
        const words = formalWords(text);
        return words.length
          ? [`${relative(process.cwd(), path)}:${line} ${words.join(", ")}`]
          : [];
      }),
    );
    expect(found).toEqual([]);
  });
});
