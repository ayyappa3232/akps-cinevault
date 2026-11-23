/**
 * Pure helpers for the movie catalogue (no React, no Firebase) so they are easy to test.
 *
 * STORAGE MODEL (why shards): Firestore bills one read per document, and Spark allows 50,000 reads/day.
 * So movies are grouped into a few documents ("shards") per section + language, e.g. past__telugu.
 * A visitor loads ~10-20 documents once, then (via the version number) usually just 1 read.
 */
import { SECTIONS } from "../config/constants";

export const slug = (text) => String(text || "other").toLowerCase().replace(/[^a-z]/g, "") || "other";

/** Readable id from a title and year: "The Godfather", 1972 -> "the-godfather-1972". */
export const idFor = (title, year) =>
  [String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "movie", year].filter(Boolean).join("-");

/** "past__telugu": the Firestore document id that holds this movie. */
export const shardIdFor = (movie) =>
  `${SECTIONS.includes(movie.section) ? movie.section : "past"}__${slug(movie.lang)}`;

/**
 * Era comes from the release year unless the movie sets its own:
 * classic <=1989, modern-classic 1990-2019, recent 2020..(this year-2), current = last 2 years, upcoming section.
 */
export function eraFor(movie, thisYear = new Date().getFullYear()) {
  if (movie.section === "upcoming") return "upcoming";
  if (movie.year <= 1989) return "classic";
  if (movie.year <= 2019) return "modern-classic";
  return movie.year >= thisYear - 1 ? "current" : "recent";
}

/** Fill defaults so the UI can rely on every field existing. */
export function normalizeMovie(raw) {
  const section = SECTIONS.includes(raw.section) ? raw.section : "past";
  const movie = {
    original: "", backdrop: "", poster: "", imdb: null, duration: null, country: "", director: "", cast: [],
    why: "", trailer: "", ott: [], featured: false, must: false, gem: false, trending: false,
    collections: [], similar: [], genres: [], releaseDate: "", parentGuide: null, learning: [], watchFor: [],
    historicalImportance: "", added: "",
    status: section === "upcoming" ? "announced" : "released",
    ...raw,
    section,
  };
  movie.year = Number(movie.year) || 0;
  movie.era = raw.era || eraFor(movie);
  return movie;
}

/** Smallest JSON for storage: drops `section` (the shard knows it), defaults and undefined values. */
export function compactMovie(movie) {
  const defaults = normalizeMovie({ id: movie.id, section: movie.section });
  const always = new Set(["id", "title", "year", "lang", "category", "genres", "synopsis"]);
  const out = {};
  for (const [key, value] of Object.entries(movie)) {
    if (key === "section" || key === "era" || value === undefined) continue;
    if (!always.has(key) && JSON.stringify(value) === JSON.stringify(defaults[key])) continue;
    out[key] = value;
  }
  if (movie.era && movie.era !== eraFor(movie)) out.era = movie.era;
  if (out.parentGuide) {
    out.parentGuide = Object.fromEntries(
      Object.entries(out.parentGuide).filter(([, v]) => (Array.isArray(v) ? v.length : v)),
    );
  }
  return JSON.parse(JSON.stringify(out)); // removes undefined/NaN; Firestore rejects them
}

/** { shardId: { section, lang, movies: [compact...] } }: the exact shape written to Firestore. */
export function groupIntoShards(movies) {
  const shards = {};
  for (const movie of movies) {
    const id = shardIdFor(movie);
    shards[id] ??= { section: movie.section, lang: movie.lang, movies: [] };
    shards[id].movies.push(compactMovie(movie));
  }
  for (const shard of Object.values(shards)) shard.movies.sort((a, b) => a.title.localeCompare(b.title));
  return shards;
}

/** Which shard documents must be written (object) or deleted (null) to go from `prev` to `next`. */
export function diffShards(prevMovies, nextMovies) {
  const a = groupIntoShards(prevMovies);
  const b = groupIntoShards(nextMovies);
  const changes = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!b[id]) changes[id] = null;
    else if (JSON.stringify(a[id]) !== JSON.stringify(b[id])) changes[id] = b[id];
  }
  return changes;
}

/** Approximate stored size of a shard in bytes (Firestore limit: 1 MiB per document). */
export const shardBytes = (shard) => new TextEncoder().encode(JSON.stringify(shard)).length;

/** Insert or replace a movie. `previousId` is the id before editing (the id itself may change). */
export function upsertMovie(list, movie, previousId = movie.id) {
  return [...list.filter((m) => m.id !== previousId && m.id !== movie.id), movie];
}

/** Stable hue 0-360 from an id, used for generated covers. */
export function hueOf(id) {
  let h = 0;
  for (const c of String(id || "x")) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
