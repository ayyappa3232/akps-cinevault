/**
 * npm run build:index
 * Browsers cannot list folders, so data/index.json names every movie file. This script scans
 * data/movies/{past,streaming,upcoming}/*.json and rewrites it. Files starting with "_" are skipped.
 */
const fs = require("fs");
const path = require("path");
const Catalogue = require("../catalogue.js");

const dataDir = path.join(__dirname, "..", "data");

function buildIndex() {
  const files = [];
  for (const section of Catalogue.SECTIONS) {
    const folder = path.join(dataDir, "movies", section);
    if (!fs.existsSync(folder)) continue;
    fs.readdirSync(folder)
      .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
      .forEach((name) => files.push(`movies/${section}/${name}`));
  }
  files.sort(Catalogue.compareFiles);
  fs.writeFileSync(path.join(dataDir, "index.json"), JSON.stringify({ files }, null, 2) + "\n");
  return files;
}

module.exports = buildIndex;
if (require.main === module)
  console.log(
    buildIndex()
      .map((f) => "  " + f)
      .join("\n") + "\nindex.json updated.",
  );
