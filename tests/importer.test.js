import { describe, expect, it } from "vitest";
import { analyzeImport, normTitle, parseImportText, selectImport } from "../src/lib/importer";
import { normalizeMovie } from "../src/lib/catalogue";

const row = (o = {}) => ({ section: "past", id: "a-2000", title: "A", year: 2000, lang: "Telugu", category: "Indian", genres: ["Drama"], synopsis: "x", ...o });

describe("parseImportText", () => {
  it("accepts array, {movies}, and a single object", () => {
    expect(parseImportText(JSON.stringify([row()]))).toHaveLength(1);
    expect(parseImportText(JSON.stringify({ movies: [row(), row({ id: "b" })] }))).toHaveLength(2);
    expect(parseImportText(JSON.stringify(row()))).toHaveLength(1);
  });
  it("explains bad input", () => {
    expect(() => parseImportText("{oops")).toThrow(/Not valid JSON/);
    expect(() => parseImportText('{"hello":1}')).toThrow(/Expected an array/);
  });
});

describe("analyzeImport", () => {
  const existing = [normalizeMovie(row({ id: "godfather-1972", title: "The Godfather", year: 1972, lang: "English", category: "Hollywood" }))];

  it("marks new, update (same id) and similar (same title+year, different id)", () => {
    const { items, counts } = analyzeImport([
      row({ id: "fresh-2001", title: "Fresh" }),
      row({ id: "godfather-1972", title: "The Godfather", year: 1972, lang: "English", category: "Hollywood" }),
      row({ id: "the-godfather-copy", title: "the godfather!", year: 1972, lang: "English", category: "Hollywood" }),
    ], existing);
    expect(items.map((i) => i.status)).toEqual(["new", "update", "similar"]);
    expect(counts).toEqual({ new: 1, update: 1, similar: 1 });
  });
  it("notes same title in a different year (remake)", () => {
    const { items } = analyzeImport([row({ id: "gf-2030", title: "The Godfather", year: 2030, lang: "English", category: "Hollywood" })], existing);
    expect(items[0].status).toBe("new");
    expect(items[0].note).toMatch(/remake/);
  });
  it("catches duplicates inside one import", () => {
    const a = analyzeImport([row(), row({ id: "other-id" }), row()], []);
    expect(a.items.map((i) => i.status)).toEqual(["new", "similar"]); // second has same title+year
    expect(a.errors.join()).toMatch(/more than once/); // third repeats an id
  });
  it("reports invalid rows and ignores _note keys", () => {
    const a = analyzeImport([row({ _note: "ignore me" }), { title: "Broken" }, "nope"], []);
    expect(a.items).toHaveLength(1);
    expect(a.items[0].movie).not.toHaveProperty("_note");
    expect(a.errors.length).toBeGreaterThanOrEqual(2);
  });
  it("selectImport newOnly skips updates and similar", () => {
    const { items } = analyzeImport([row({ id: "n-2001", title: "N" }), row({ id: "godfather-1972", title: "The Godfather", year: 1972, lang: "English", category: "Hollywood" })], existing);
    expect(selectImport(items, "all")).toHaveLength(2);
    expect(selectImport(items, "newOnly").map((m) => m.id)).toEqual(["n-2001"]);
  });
  it("normTitle ignores case and punctuation", () => expect(normTitle("  The  Godfather! ")).toBe("the godfather"));
});
