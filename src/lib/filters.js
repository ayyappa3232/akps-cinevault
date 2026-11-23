/** Filtering and sorting for the All Movies page (pure functions). */
export const DEFAULT_FILTERS = {
  q: "", cat: "", lang: "", genre: "", ott: "", country: "", year: "", imdb: "", prate: "",
  flag: "", section: "", era: "", kids: "", sort: "added",
};

const SORTS = {
  added: (a, b) => (b.added || "").localeCompare(a.added || ""),
  imdb: (a, b) => (b.imdb || 0) - (a.imdb || 0),
  year: (a, b) => b.year - a.year,
  old: (a, b) => a.year - b.year,
  soon: (a, b) => (a.releaseDate || "9999").localeCompare(b.releaseDate || "9999"),
  title: (a, b) => a.title.localeCompare(b.title),
};

/** `reviews` is the visitor's own { movieId: { rating } } map (for "My rating" filter/sort). */
export function applyFilters(movies, f, reviews = {}) {
  const q = f.q.trim().toLowerCase();
  const mine = (m) => reviews[m.id]?.rating || 0;
  const list = movies.filter(
    (m) =>
      (!q ||
        [m.title, m.original, m.director, m.cast.join(" "), m.genres.join(" "), m.lang]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      (!f.cat || m.category === f.cat) &&
      (!f.lang || m.lang === f.lang) &&
      (!f.genre || m.genres.includes(f.genre)) &&
      (!f.ott || m.ott.some((o) => o.p === f.ott)) &&
      (!f.country || m.country === f.country) &&
      (!f.year || m.year >= +f.year) &&
      (!f.imdb || (m.imdb || 0) >= +f.imdb) &&
      (!f.prate || mine(m) >= +f.prate) &&
      (!f.flag || m[f.flag]) &&
      (!f.section || m.section === f.section) &&
      (!f.era || m.era === f.era) &&
      (!f.kids || m.parentGuide?.children === f.kids),
  );
  const sorter = f.sort === "mine" ? (a, b) => mine(b) - mine(a) : SORTS[f.sort] || SORTS.added;
  return [...list].sort(sorter);
}
