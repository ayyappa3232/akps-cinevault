/**
 * npm run check — validates every movie file and prints problems a developer can act on.
 * Exit code 1 when there are errors (so you can use it in CI). Warnings do not fail the check.
 */
const fs = require("fs");
const path = require("path");
const Catalogue = require("../catalogue.js");

const root = path.join(__dirname, "..");
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const CATEGORIES = [
  "Indian",
  "Hollywood",
  "Korean",
  "International",
  "Japanese",
  "Documentaries",
  "Animation",
];

let errors = 0;
let warnings = 0;
const error = (where, text) => (errors++, console.log(`✗ ${where}: ${text}`));
const warn = (where, text) => (warnings++, console.log(`! ${where}: ${text}`));

const config = read("data/config.json");
const indexed = read("data/index.json").files;

// 1. Is index.json in sync with the folders?
const onDisk = [];
for (const section of Catalogue.SECTIONS) {
  const folder = path.join(root, "data/movies", section);
  if (fs.existsSync(folder))
    fs.readdirSync(folder)
      .filter((n) => n.endsWith(".json") && !n.startsWith("_"))
      .forEach((n) => onDisk.push(`movies/${section}/${n}`));
}
onDisk
  .filter((f) => !indexed.includes(f))
  .forEach((f) => error("index.json", `missing ${f} (run: npm run build:index)`));
indexed
  .filter((f) => !onDisk.includes(f))
  .forEach((f) => error("index.json", `lists ${f} but the file does not exist`));

// 2. Validate each movie.
const ids = new Map();
let total = 0;
for (const file of onDisk) {
  let list;
  try {
    list = read("data/" + file);
  } catch (e) {
    error(file, "invalid JSON: " + e.message);
    continue;
  }
  if (!Array.isArray(list)) {
    error(file, "must contain a JSON array");
    continue;
  }
  const section = Catalogue.sectionOf(file);
  list.forEach((movie, i) => {
    total++;
    const where = `${file} → ${movie.title || "#" + (i + 1)}`;
    if (!movie.id) error(where, "missing id");
    else {
      if (!/^[\w-]+$/.test(movie.id)) error(where, "id may only use letters, numbers, - and _");
      if (ids.has(movie.id)) error(where, `duplicate id (also in ${ids.get(movie.id)})`);
      ids.set(movie.id, file);
    }
    ["title", "year", "lang", "synopsis", "category"].forEach(
      (k) => movie[k] || error(where, "missing " + k),
    );
    if (!movie.genres?.length) error(where, "missing genres");
    if (movie.category && !CATEGORIES.includes(movie.category))
      error(where, `invalid category "${movie.category}"`);
    if (movie.lang && !Object.values(config.languages).includes(movie.lang))
      error(where, `unknown language "${movie.lang}" (add it to data/config.json)`);
    (movie.ott || []).forEach((o) => config.platforms[o.p] || error(where, `unknown OTT "${o.p}"`));
    if (section === "streaming" && !movie.ott?.length)
      error(where, "movies in streaming/ need at least one OTT entry");

    const status = movie.status || (section === "upcoming" ? "announced" : "released");
    if (!Catalogue.STATUSES.includes(status)) error(where, `invalid status "${status}"`);
    else if (section === "upcoming" && status === "released")
      error(where, 'upcoming movies cannot have status "released"');
    else if (section !== "upcoming" && status !== "released")
      error(where, `status "${status}" belongs in the upcoming/ folder`);
    if (movie.releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(movie.releaseDate))
      error(where, "releaseDate must look like 2027-03-25");
    if (movie.era && !Catalogue.ERAS.includes(movie.era)) error(where, `invalid era "${movie.era}"`);
    if (movie.parentGuide && !Catalogue.CHILD_LEVELS.includes(movie.parentGuide.children))
      error(where, `parentGuide.children must be one of ${Catalogue.CHILD_LEVELS.join(", ")}`);

    // Soft checks
    const expectedFile = Catalogue.fileFor({ section, lang: movie.lang });
    if (file !== expectedFile)
      warn(where, `language is ${movie.lang} but it lives in ${file} (usual file: ${expectedFile})`);
    if (!movie.parentGuide) warn(where, "no parentGuide yet");
    const poster = movie.poster || `assets/posters/${movie.id}.jpg`;
    if (!/^https?:/.test(poster) && !fs.existsSync(path.join(root, poster)))
      warn(where, `poster file missing: ${poster}`);
  });
}
console.log(`\n${total} movies in ${onDisk.length} files · ${errors} error(s) · ${warnings} warning(s)`);
process.exit(errors ? 1 : 0);
