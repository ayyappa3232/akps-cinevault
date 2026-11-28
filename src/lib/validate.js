/**
 * Validation shared by the admin form, JSON import and the dashboard health check.
 * Returns plain-English messages; an empty array means the movie is fine.
 */
import {
  CATEGORIES, CHILD_LEVELS, ERAS, LANGUAGE_NAMES, OTT_STATUSES, PLATFORMS, SECTIONS, STATUSES,
} from "../config/constants";

export function validateMovie(movie) {
  const name = movie.title || movie.id || "Untitled";
  const errors = [];
  const bad = (text) => errors.push(`${name}: ${text}`);

  if (!movie.id) bad("missing id");
  else if (!/^[\w-]+$/.test(movie.id)) bad("id may only use letters, numbers, - and _");
  ["title", "year", "lang", "synopsis", "category"].forEach((key) => movie[key] || bad(`missing ${key}`));
  if (!SECTIONS.includes(movie.section)) bad(`section must be one of ${SECTIONS.join(", ")}`);
  if (!movie.genres?.length) bad("missing genres");
  if (movie.year && (movie.year < 1888 || movie.year > 2100)) bad("year looks wrong");
  if (movie.imdb != null && (movie.imdb < 0 || movie.imdb > 10)) bad("imdb must be between 0 and 10");
  if (movie.category && !CATEGORIES.includes(movie.category)) bad(`invalid category "${movie.category}"`);
  if (movie.lang && !LANGUAGE_NAMES.includes(movie.lang)) bad(`unknown language "${movie.lang}"`);

  (movie.ott || []).forEach((o) => {
    if (!PLATFORMS[o.p]) bad(`unknown OTT "${o.p}"`);
    if (o.s && !OTT_STATUSES.includes(o.s)) bad(`invalid OTT status "${o.s}"`);
    if (o.checked && !/^\d{4}-\d{2}-\d{2}$/.test(o.checked)) bad(`OTT "checked" date for ${o.p} must look like 2026-11-24`);
  });
  if (movie.section === "streaming" && !movie.ott?.length) bad("streaming movies need at least one OTT entry");

  if (!STATUSES.includes(movie.status)) bad(`invalid status "${movie.status}"`);
  else if (movie.section === "upcoming" && movie.status === "released") bad('upcoming movies cannot be "released"');
  else if (movie.section !== "upcoming" && movie.status !== "released")
    bad(`status "${movie.status}" belongs in the upcoming section`);

  if (movie.releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(movie.releaseDate))
    bad("releaseDate must look like 2027-03-25");
  if (movie.era && !ERAS.includes(movie.era)) bad(`invalid era "${movie.era}"`);
  if (movie.parentGuide && !CHILD_LEVELS.includes(movie.parentGuide.children)) {
    bad(`parentGuide.children must be one of ${CHILD_LEVELS.join(", ")}`);
  }
  [movie.poster, movie.backdrop].forEach((url) => {
    if (url && !/^https:\/\//.test(url)) bad("image URLs must start with https://");
  });
  return errors;
}

/** Validate a whole list, including duplicate ids. */
export function validateCatalogue(movies) {
  const seen = new Set();
  const errors = [];
  for (const movie of movies) {
    errors.push(...validateMovie(movie));
    if (movie.id && seen.has(movie.id)) errors.push(`${movie.title || movie.id}: duplicate id "${movie.id}"`);
    seen.add(movie.id);
  }
  return errors;
}
