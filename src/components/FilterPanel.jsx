import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { CATEGORIES, ERA_LABELS, PLATFORMS } from "../config/constants";
import { resetFilters, setFilter } from "../store/uiSlice";
import { selectMovies } from "../store/selectors";
import Select, { withAll } from "./Select";

const unique = (values) => [...new Set(values.filter(Boolean))].sort();
const opt = (value, label) => ({ value, label });

/** [key, label, options]. Language/genre/country/year options come from the catalogue itself. */
function useFields(movies) {
  return useMemo(
    () => [
      ["cat", "Category", withAll(CATEGORIES)],
      ["lang", "Language", withAll(unique(movies.map((m) => m.lang)))],
      ["genre", "Genre", withAll(unique(movies.flatMap((m) => m.genres)))],
      ["ott", "Streaming on", withAll(Object.keys(PLATFORMS))],
      ["country", "Country", withAll(unique(movies.map((m) => m.country)))],
      ["year", "Released from", withAll(unique(movies.map((m) => String(m.year))).reverse())],
      ["imdb", "IMDb at least", withAll(["9", "8.5", "8", "7.5", "7"])],
      ["prate", "My rating at least", withAll(["5", "4", "3", "2", "1"])],
      ["flag", "Show", [opt("", "Everything"), opt("must", "Must watch"), opt("gem", "Hidden gems")]],
      ["section", "Section", [opt("", "Everything"), opt("streaming", "Streaming now"), opt("past", "Past"), opt("upcoming", "Upcoming")]],
      ["era", "Era", [opt("", "Any era"), ...Object.entries(ERA_LABELS).map(([v, l]) => opt(v, l))]],
      ["kids", "Child suitability", [opt("", "Any"), opt("safe", "Child-friendly"), opt("with-parental-guidance", "Parental guidance"), opt("not-recommended", "Not for children")]],
      ["sort", "Sort by", [opt("added", "Newest added"), opt("imdb", "IMDb rating"), opt("year", "Year, newest"), opt("old", "Year, oldest"), opt("soon", "Release date, soonest"), opt("title", "Title A–Z"), opt("mine", "My rating")]],
    ],
    [movies],
  );
}

/**
 * Search box + "Filters" button. The filters live in a sheet (bottom sheet on phones, centred on desktop) that fits
 * on one screen, with a live result count. Active filters are shown as removable chips under the search box.
 */
export default function FilterBar({ count }) {
  const dispatch = useDispatch();
  const f = useSelector((s) => s.ui.filters);
  const movies = useSelector(selectMovies);
  const fields = useFields(movies);
  const [open, setOpen] = useState(false);

  const active = fields.filter(([key]) => key !== "sort" && f[key] !== "");
  const valueLabel = (key, options) => options.find((o) => String(o.value) === String(f[key]))?.label ?? f[key];

  return (
    <>
      <div className="fbar">
        <input type="search" placeholder="Search title, cast, director…" value={f.q} onChange={(e) => dispatch(setFilter({ q: e.target.value }))} aria-label="Search" />
        <button className="btn fbtn" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 6h18M7 12h10M10 18h4" /></svg>
          Filters{active.length > 0 && <span className="count">{active.length}</span>}
        </button>
      </div>
      {active.length > 0 && (
        <div className="achips">
          {active.map(([key, label, options]) => (
            <button key={key} className="achip" onClick={() => dispatch(setFilter({ [key]: "" }))} aria-label={`Remove filter ${label}`}>
              {label}: {valueLabel(key, options)} <span aria-hidden="true">✕</span>
            </button>
          ))}
          <button className="link" onClick={() => dispatch(resetFilters())}>Clear all</button>
        </div>
      )}
      {open && <FilterSheet fields={fields} filters={f} count={count} onClose={() => setOpen(false)} />}
    </>
  );
}

function FilterSheet({ fields, filters, count, onClose }) {
  const dispatch = useDispatch();
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className="sheet fsheet" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label="Filters">
      <div className="sc">
        <div className="sheet-head">
          <h2>Filters</h2>
          <button className="btn" onClick={() => ref.current.close()}>Done</button>
        </div>
        <div className="fgrid">
          {fields.map(([key, label, options]) => (
            <label className="sel" key={key}>
              <span>{label}</span>
              <Select label={label} value={filters[key]} onChange={(value) => dispatch(setFilter({ [key]: value }))} options={options} />
            </label>
          ))}
        </div>
        <div className="sheet-foot">
          <button className="btn" onClick={() => dispatch(resetFilters())}>Clear all</button>
          <button className="btn pri" onClick={() => ref.current.close()}>Show {count} movie{count === 1 ? "" : "s"}</button>
        </div>
      </div>
    </dialog>
  );
}
