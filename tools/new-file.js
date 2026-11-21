/**
 * npm run new:file -- <section> <language>
 *   e.g. npm run new:file -- upcoming hindi   →  data/movies/upcoming/hindiMovies.json
 * Creates an empty movie file (if missing) and refreshes data/index.json.
 */
const fs = require("fs");
const path = require("path");
const Catalogue = require("../catalogue.js");
const buildIndex = require("./build-index.js");

const [section, language] = process.argv.slice(2);
if (!Catalogue.SECTIONS.includes(section) || !language) {
  console.error(`Usage: npm run new:file -- <${Catalogue.SECTIONS.join("|")}> <language>`);
  process.exit(1);
}
const file = Catalogue.fileFor({ section, lang: language });
const full = path.join(__dirname, "..", "data", file);
fs.mkdirSync(path.dirname(full), { recursive: true });
if (fs.existsSync(full)) console.log("Already exists: data/" + file);
else {
  fs.writeFileSync(full, "[]\n");
  console.log("Created data/" + file);
}
buildIndex();
console.log("index.json updated.");
