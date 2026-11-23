/**
 * JSON import analysis (pure). Accepts several shapes, validates every movie and finds duplicates
 * BEFORE anything is written, so the admin can decide.
 */
import { normalizeMovie } from "./catalogue";
import { validateMovie } from "./validate";

/** Text -> array of rows. Accepts [ … ], { "movies": [ … ] } or a single movie object. */
export function parseImportText(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch (error) {
    throw new Error(`Not valid JSON: ${error.message}`);
  }
  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json.movies)) return json.movies;
  if (json && typeof json === "object" && json.title) return [json];
  throw new Error('Expected an array of movies, { "movies": [ … ] } or a single movie object.');
}

/** "The Godfather!" and "the godfather" compare equal. */
export const normTitle = (title) =>
  String(title || "").toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Status of each valid movie:
 *   new      nothing similar exists
 *   update   same id already exists (importing replaces it)
 *   similar  different id but same title AND year (exists already, or earlier in this import): likely a duplicate
 * `note` adds softer hints, e.g. same title but a different year (remake?).
 */
export function analyzeImport(rows, existing) {
  const byId = new Map(existing.map((m) => [m.id, m]));
  const byTitleYear = new Map(existing.map((m) => [`${normTitle(m.title)}|${m.year}`, m]));
  const byTitle = new Map();
  existing.forEach((m) => byTitle.set(normTitle(m.title), [...(byTitle.get(normTitle(m.title)) || []), m]));

  const items = [];
  const errors = [];
  const seenIds = new Set();
  const seenTitleYear = new Map();

  rows.forEach((row, i) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return errors.push(`Entry ${i + 1}: not a movie object`);
    const movie = normalizeMovie(Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith("_")))); // "_note" keys ignored
    const problems = validateMovie(movie);
    if (problems.length) return errors.push(...problems);
    if (seenIds.has(movie.id)) return errors.push(`${movie.title}: id "${movie.id}" appears more than once in this import`);
    seenIds.add(movie.id);

    const key = `${normTitle(movie.title)}|${movie.year}`;
    let status = "new";
    let match = null;
    let note = "";
    if (byId.has(movie.id)) {
      status = "update";
      match = byId.get(movie.id);
    } else if (byTitleYear.has(key)) {
      status = "similar";
      match = byTitleYear.get(key);
    } else if (seenTitleYear.has(key)) {
      status = "similar";
      match = seenTitleYear.get(key);
      note = "also appears earlier in this import";
    } else if (byTitle.get(normTitle(movie.title))?.length) {
      note = `same title as the ${byTitle.get(normTitle(movie.title))[0].year} entry already in the catalogue (remake?)`;
    }
    if (!seenTitleYear.has(key)) seenTitleYear.set(key, movie);
    items.push({ movie, status, existing: match, note });
  });

  const count = (status) => items.filter((i) => i.status === status).length;
  return { items, errors, total: rows.length, counts: { new: count("new"), update: count("update"), similar: count("similar") } };
}

/** choice "all": import everything. choice "newOnly": skip updates and likely duplicates. */
export const selectImport = (items, choice) =>
  (choice === "newOnly" ? items.filter((i) => i.status === "new") : items).map((i) => i.movie);
