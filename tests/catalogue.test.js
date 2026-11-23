import { describe, expect, it } from "vitest";
import { compactMovie, diffShards, eraFor, groupIntoShards, normalizeMovie, shardIdFor, upsertMovie } from "../src/lib/catalogue";
import { validateCatalogue, validateMovie } from "../src/lib/validate";
import { applyFilters, DEFAULT_FILTERS } from "../src/lib/filters";

const base = {
  id: "a-2000", title: "A", year: 2000, lang: "Telugu", category: "Indian", genres: ["Drama"],
  synopsis: "x", section: "past", ott: [],
};
const movie = (o = {}) => normalizeMovie({ ...base, ...o });

describe("era", () => {
  it("derives from year and section", () => {
    expect(eraFor({ year: 1957, section: "past" }, 2026)).toBe("classic");
    expect(eraFor({ year: 2007, section: "past" }, 2026)).toBe("modern-classic");
    expect(eraFor({ year: 2022, section: "past" }, 2026)).toBe("recent");
    expect(eraFor({ year: 2026, section: "streaming" }, 2026)).toBe("current");
    expect(eraFor({ year: 2030, section: "upcoming" }, 2026)).toBe("upcoming");
  });
  it("respects a manual override", () => expect(movie({ era: "modern-classic", year: 2022 }).era).toBe("modern-classic"));
});

describe("shards", () => {
  it("groups by section and language", () => {
    const shards = groupIntoShards([movie(), movie({ id: "b", title: "B", lang: "Hindi" }), movie({ id: "c", title: "C", section: "upcoming", status: "announced" })]);
    expect(Object.keys(shards).sort()).toEqual(["past__hindi", "past__telugu", "upcoming__telugu"]);
  });
  it("shardIdFor is lowercase letters only", () => expect(shardIdFor({ section: "past", lang: "Telugu" })).toBe("past__telugu"));
  it("compact removes defaults and section but keeps required fields", () => {
    const c = compactMovie(movie());
    expect(c).not.toHaveProperty("section");
    expect(c).not.toHaveProperty("cast");
    expect(c).toMatchObject({ id: "a-2000", title: "A", year: 2000, lang: "Telugu" });
  });
  it("diff writes only changed shards and deletes emptied ones", () => {
    const a = movie();
    const b = movie({ id: "b", title: "B", lang: "Hindi" });
    expect(Object.keys(diffShards([a, b], [a, b]))).toEqual([]);
    expect(Object.keys(diffShards([a, b], [{ ...a, synopsis: "changed" }, b]))).toEqual(["past__telugu"]);
    expect(diffShards([a, b], [a])).toEqual({ past__hindi: null });
  });
  it("moving a movie between sections touches both shards", () => {
    const a = movie();
    const moved = { ...a, section: "streaming", ott: [{ p: "Netflix", s: "unverified" }] };
    expect(Object.keys(diffShards([a], [moved])).sort()).toEqual(["past__telugu", "streaming__telugu"]);
  });
  it("upsert replaces by id and supports renaming the id", () => {
    const a = movie();
    expect(upsertMovie([a], { ...a, title: "New" })).toHaveLength(1);
    expect(upsertMovie([a], { ...a, id: "renamed" }, "a-2000").map((m) => m.id)).toEqual(["renamed"]);
  });
});

describe("validation", () => {
  it("accepts a valid movie", () => expect(validateMovie(movie())).toEqual([]));
  it("flags missing and wrong fields", () => {
    const errors = validateMovie(movie({ lang: "Telgu", category: "Nope", genres: [], synopsis: "" })).join("|");
    expect(errors).toMatch(/unknown language/);
    expect(errors).toMatch(/invalid category/);
    expect(errors).toMatch(/missing genres/);
    expect(errors).toMatch(/missing synopsis/);
  });
  it("streaming needs OTT; upcoming cannot be released; past cannot be scheduled", () => {
    expect(validateMovie(movie({ section: "streaming" })).join()).toMatch(/OTT/);
    expect(validateMovie(movie({ section: "upcoming", status: "released" })).join()).toMatch(/cannot be "released"/);
    expect(validateMovie(movie({ status: "scheduled" })).join()).toMatch(/belongs in the upcoming/);
  });
  it("rejects unknown OTT, bad date, non-https images", () => {
    const e = validateMovie(movie({ ott: [{ p: "Nope" }], releaseDate: "25/03/2027", poster: "http://x/y.jpg" })).join("|");
    expect(e).toMatch(/unknown OTT/);
    expect(e).toMatch(/releaseDate/);
    expect(e).toMatch(/https/);
  });
  it("finds duplicate ids", () => expect(validateCatalogue([movie(), movie()]).join()).toMatch(/duplicate id/));
});

describe("filters", () => {
  const list = [
    movie({ id: "1", title: "Alpha", year: 1957, imdb: 8.5 }),
    movie({ id: "2", title: "Beta", year: 2020, lang: "Hindi", parentGuide: { children: "safe" } }),
  ];
  it("searches, filters and sorts", () => {
    expect(applyFilters(list, { ...DEFAULT_FILTERS, q: "alp" })).toHaveLength(1);
    expect(applyFilters(list, { ...DEFAULT_FILTERS, lang: "Hindi" })[0].id).toBe("2");
    expect(applyFilters(list, { ...DEFAULT_FILTERS, kids: "safe" })[0].id).toBe("2");
    expect(applyFilters(list, { ...DEFAULT_FILTERS, sort: "year" })[0].id).toBe("2");
    expect(applyFilters(list, { ...DEFAULT_FILTERS, era: "classic" })[0].id).toBe("1");
  });
});
