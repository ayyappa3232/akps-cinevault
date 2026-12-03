import { beforeEach, describe, expect, it } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import catalogue, { fetchCatalogue, hydrateFromCache } from "../src/store/catalogueSlice";
import { catalogueStats } from "../src/lib/adminStats";
import { markChecked, ottKey } from "../src/lib/ott";
import { clearCache, readCatalogueCache, writeCache } from "../src/lib/catalogueCache";
import { normalizeMovie } from "../src/lib/catalogue";

const m = (o = {}) => normalizeMovie({ id: "a", title: "A", year: 2000, lang: "Telugu", category: "Indian", genres: ["Drama"], synopsis: "x", section: "past", ...o });

describe("catalogueStats", () => {
  const list = [m({ id: "1", title: "B", added: "2026-01-02" }), m({ id: "2", title: "A", lang: "Hindi", section: "streaming", ott: [{ p: "Netflix" }], added: "2026-03-01" }), m({ id: "3", title: "C", added: "2026-03-01" })];
  const s = catalogueStats(list);
  it("counts totals, sections and languages (most first)", () => {
    expect(s.total).toBe(3);
    expect(s.bySection.map((x) => [x.key, x.value])).toEqual([["past", 2], ["streaming", 1], ["upcoming", 0]]);
    expect(s.byLanguage).toEqual([{ label: "Telugu", value: 2 }, { label: "Hindi", value: 1 }]);
  });
  it("recent = newest added first, ties by title", () => expect(s.recent.map((x) => x.id)).toEqual(["2", "3", "1"]));
});

describe("markChecked (bulk re-check)", () => {
  const list = [m({ id: "x", ott: [{ p: "Netflix", s: "verified" }, { p: "ZEE5", s: "verified" }] }), m({ id: "y", ott: [{ p: "Aha", s: "verified" }] })];
  it("stamps only the chosen entries and leaves the rest untouched", () => {
    const next = markChecked(list, [ottKey(list[0], list[0].ott[0])], "2026-11-27");
    expect(next[0].ott[0].checked).toBe("2026-11-27");
    expect(next[0].ott[1].checked).toBeUndefined();
    expect(next[1]).toBe(list[1]); // same object: not rewritten
  });
});

describe("catalogue cache + instant start", () => {
  beforeEach(() => {
    const data = {};
    globalThis.localStorage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)), removeItem: (k) => delete data[k] };
  });
  it("round-trips a cached catalogue and tags movies with their section", () => {
    expect(readCatalogueCache()).toBeNull();
    writeCache(4, { past__telugu: { section: "past", lang: "Telugu", movies: [{ id: "a", title: "A" }] } });
    expect(readCatalogueCache()).toEqual({ version: 4, movies: [{ id: "a", title: "A", section: "past" }] });
    clearCache();
    expect(readCatalogueCache()).toBeNull();
  });
  it("cached render stays visible while revalidating, and even if the network fails", () => {
    const store = configureStore({ reducer: { catalogue } });
    store.dispatch(hydrateFromCache({ version: 4, movies: [{ id: "a", title: "A", year: 2000, lang: "Telugu", section: "past" }] }));
    expect(store.getState().catalogue).toMatchObject({ status: "ready", fresh: false });
    store.dispatch(fetchCatalogue.pending("req"));
    expect(store.getState().catalogue.status).toBe("ready"); // no flicker back to a skeleton
    store.dispatch(fetchCatalogue.rejected(new Error("offline"), "req"));
    expect(store.getState().catalogue.status).toBe("ready"); // no error page over cached movies
    store.dispatch(fetchCatalogue.fulfilled({ version: 5, movies: [] }, "req"));
    expect(store.getState().catalogue).toMatchObject({ status: "ready", fresh: true, version: 5 });
  });
  it("with no cache: loading, then error on failure", () => {
    const store = configureStore({ reducer: { catalogue } });
    store.dispatch(fetchCatalogue.pending("req"));
    expect(store.getState().catalogue.status).toBe("loading");
    store.dispatch(fetchCatalogue.rejected(new Error("offline"), "req"));
    expect(store.getState().catalogue.status).toBe("error");
  });
});
