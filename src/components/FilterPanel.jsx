import { useDispatch, useSelector } from "react-redux";
import { CATEGORIES, ERA_LABELS, PLATFORMS } from "../config/constants";
import { resetFilters, setFilter } from "../store/uiSlice";
import { selectMovies } from "../store/selectors";
import Select, { withAll } from "./Select";

const unique = (values) => [...new Set(values.filter(Boolean))].sort();

/** Labelled filter panel for All Movies. Options for language/genre/country/year come from the catalogue itself. */
export default function FilterPanel() {
  const dispatch = useDispatch();
  const f = useSelector((s) => s.ui.filters);
  const movies = useSelector(selectMovies);
  const set = (key) => (value) => dispatch(setFilter({ [key]: value }));
  const field = (key, label, options) => (
    <label className="sel">
      <span>{label}</span>
      <Select label={label} value={f[key]} onChange={set(key)} options={options} />
    </label>
  );
  return (
    <div className="filters">
      <input type="search" placeholder="Search title, cast, director…" value={f.q} onChange={(e) => set("q")(e.target.value)} aria-label="Search" />
      <div className="fg">
        {field("cat", "Category", withAll(CATEGORIES))}
        {field("lang", "Language", withAll(unique(movies.map((m) => m.lang))))}
        {field("genre", "Genre", withAll(unique(movies.flatMap((m) => m.genres))))}
        {field("ott", "Streaming on", withAll(Object.keys(PLATFORMS)))}
        {field("country", "Country", withAll(unique(movies.map((m) => m.country))))}
        {field("year", "Released from", withAll(unique(movies.map((m) => String(m.year))).reverse()))}
        {field("imdb", "IMDb at least", withAll(["9", "8.5", "8", "7.5", "7"]))}
        {field("prate", "My rating at least", withAll(["5", "4", "3", "2", "1"]))}
        {field("flag", "Show", [{ value: "", label: "Everything" }, { value: "must", label: "Must watch" }, { value: "gem", label: "Hidden gems" }])}
        {field("section", "Section", [{ value: "", label: "Everything" }, { value: "streaming", label: "Streaming now" }, { value: "past", label: "Past" }, { value: "upcoming", label: "Upcoming" }])}
        {field("era", "Era", [{ value: "", label: "Any era" }, ...Object.entries(ERA_LABELS).map(([value, label]) => ({ value, label }))])}
        {field("kids", "Child suitability", [{ value: "", label: "Any" }, { value: "safe", label: "Child-friendly" }, { value: "with-parental-guidance", label: "Parental guidance" }, { value: "not-recommended", label: "Not for children" }])}
        {field("sort", "Sort by", [
          { value: "added", label: "Newest added" }, { value: "imdb", label: "IMDb rating" }, { value: "year", label: "Year, newest" },
          { value: "old", label: "Year, oldest" }, { value: "soon", label: "Release date, soonest" }, { value: "title", label: "Title A–Z" }, { value: "mine", label: "My rating" },
        ])}
      </div>
      <button className="btn" onClick={() => dispatch(resetFilters())}>Clear filters</button>
    </div>
  );
}
