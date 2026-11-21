/**
 * catalogue.js — loads the movie catalogue from JSON files in /data and holds the shared rules.
 *
 * FOLDER LAYOUT
 *   data/config.json                   platforms (OTT link templates), collections, languages
 *   data/index.json                    list of movie files to load (generated: npm run build:index)
 *   data/movies/past/<lang>Movies.json       released earlier
 *   data/movies/streaming/<lang>Movies.json  available on an Indian OTT now
 *   data/movies/upcoming/<lang>Movies.json   not released yet
 *   data/_template.json                a fully filled example entry (not loaded by the app)
 *
 * The FOLDER decides a movie's `section` ("past" | "streaming" | "upcoming"); you never type it.
 * Browsers cannot list folders, so index.json names every file. `npm run build:index` writes it.
 *
 * This file also runs in Node (tools/check.js reuses the constants and eraFor below).
 */
const Catalogue = {
  SECTIONS: ["past", "streaming", "upcoming"],

  // Release stage. Movies in `past` and `streaming` are "released"; `upcoming` movies use the other four.
  STATUSES: ["released", "scheduled", "post-production", "in-production", "announced"],

  ERAS: ["classic", "modern-classic", "recent", "current", "upcoming"],

  // How suitable a film is for children (shown as the Parent guide).
  CHILD_LEVELS: ["safe", "with-parental-guidance", "not-recommended"],

  /**
   * Era is worked out from the release year unless the movie sets its own `era`.
   *   classic .......... up to 1989
   *   modern-classic ... 1990 – 2019
   *   recent ........... 2020 – (this year − 2)
   *   current .......... last year and this year
   *   upcoming ......... anything in the `upcoming` folder
   */
  eraFor(movie, thisYear = new Date().getFullYear()) {
    if (movie.section === "upcoming") return "upcoming";
    if (movie.year <= 1989) return "classic";
    if (movie.year <= 2019) return "modern-classic";
    return movie.year >= thisYear - 1 ? "current" : "recent";
  },

  /** Default file for a movie: data-relative path such as "movies/past/teluguMovies.json". */
  fileFor(movie) {
    const language =
      String(movie.lang || "other")
        .toLowerCase()
        .replace(/[^a-z]/g, "") || "other";
    return `movies/${movie.section || "past"}/${language}Movies.json`;
  },

  /** Sort helper: past, then streaming, then upcoming; alphabetical inside each. */
  compareFiles(a, b) {
    const rank = (file) => Catalogue.SECTIONS.indexOf(file.split("/")[1]);
    return rank(a) - rank(b) || a.localeCompare(b);
  },

  sectionOf(file) {
    const match = /^movies\/(past|streaming|upcoming)\//.exec(file);
    return match ? match[1] : null;
  },

  /**
   * Fetch config + every movie file. Never throws for ONE bad file: problems are collected so the
   * app can show a banner ("Could not read data/movies/past/x.json: Unexpected token …").
   * Throws only when config/index cannot be read (e.g. page opened from disk).
   */
  async load() {
    const [config, index] = await Promise.all([getJson("data/config.json"), getJson("data/index.json")]);
    window.PLATFORMS = config.platforms || {};
    window.COLLECTIONS = config.collections || [];
    window.LANGUAGES = config.languages || {};

    const movies = [];
    const problems = [];
    const results = await Promise.allSettled(index.files.map((file) => getJson("data/" + file)));

    results.forEach((result, i) => {
      const file = index.files[i];
      if (result.status === "rejected")
        return problems.push(`Could not read data/${file}: ${result.reason.message}`);
      if (!Array.isArray(result.value)) return problems.push(`data/${file} must contain a JSON array [ … ]`);
      const section = Catalogue.sectionOf(file);
      if (!section) return problems.push(`data/${file} is not inside past/, streaming/ or upcoming/`);

      result.value.forEach((movie) => {
        movie.section = section;
        movie.sourceFile = file;
        movie.status = movie.status || (section === "upcoming" ? "announced" : "released");
        movie.era = movie.era || Catalogue.eraFor(movie);
        movies.push(movie);
      });
    });
    return { movies, problems };
  },
};

async function getJson(url) {
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

if (typeof module !== "undefined") module.exports = Catalogue; // lets Node tools reuse the rules
