import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import Select from "../components/Select";
import {
  CATEGORIES, CHILD_LEVEL_INFO, ERA_LABELS, LANGUAGE_NAMES, OTT_STATUSES, PLATFORMS, SECTION_LABELS, STATUSES, STATUS_LABELS,
} from "../config/constants";
import { env } from "../config/env";
import { eraFor, idFor, normalizeMovie } from "../lib/catalogue";
import { validateCatalogue } from "../lib/validate";
import { saveMovie } from "../store/catalogueSlice";
import { selectMovies } from "../store/selectors";
import { showToast } from "../store/uiSlice";
import ImageUpload from "./ImageUpload";
import TmdbLookup from "./TmdbLookup";

const base = `/${env.adminPath}`;
const csv = (a) => (a || []).join(", ");
const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
const num = (s) => (String(s).trim() === "" ? null : Number(s));
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const opts = (arr) => arr.map((v) => ({ value: v, label: v }));

/** Stored movie -> editable strings. */
function toForm(movie) {
  const m = normalizeMovie(movie || { id: "", title: "", year: new Date().getFullYear(), lang: "English", category: "Hollywood", synopsis: "", section: "past" });
  const g = m.parentGuide || {};
  return {
    id: m.id, title: m.title || "", original: m.original, year: String(m.year || ""), lang: m.lang, category: m.category,
    section: m.section, status: m.status, releaseDate: m.releaseDate,
    era: movie && m.era !== eraFor(m) ? m.era : "", // "" = automatic
    genres: csv(m.genres), duration: m.duration ?? "", country: m.country, director: m.director, cast: csv(m.cast),
    imdb: m.imdb ?? "", synopsis: m.synopsis || "", why: m.why, trailer: m.trailer, poster: m.poster, backdrop: m.backdrop,
    ott: m.ott.map((o) => ({ p: o.p, s: o.s || "unverified", web: o.web || "", app: o.app || "", checked: o.checked || "" })),
    featured: m.featured, must: m.must, gem: m.gem, trending: m.trending,
    collections: csv(m.collections), similar: csv(m.similar), added: m.added,
    children: g.children || "", age: g.age || "", reason: g.reason || "", concerns: csv(g.concerns),
    learning: csv(m.learning), watchFor: csv(m.watchFor), historicalImportance: m.historicalImportance,
  };
}

/** Editable strings -> movie object. */
function fromForm(f) {
  return {
    id: f.id.trim(), title: f.title.trim(), original: f.original.trim(), year: Number(f.year) || 0, lang: f.lang, category: f.category,
    section: f.section, status: f.status, releaseDate: f.releaseDate, era: f.era || undefined,
    genres: list(f.genres), duration: num(f.duration), country: f.country.trim(), director: f.director.trim(), cast: list(f.cast),
    imdb: num(f.imdb), synopsis: f.synopsis.trim(), why: f.why.trim(), trailer: f.trailer.trim(), poster: f.poster, backdrop: f.backdrop,
    ott: f.ott.filter((o) => o.p).map((o) => ({ p: o.p, s: o.s, ...(o.web ? { web: o.web } : {}), ...(o.app ? { app: o.app } : {}), ...(o.checked ? { checked: o.checked } : {}) })),
    featured: f.featured, must: f.must, gem: f.gem, trending: f.trending,
    collections: list(f.collections), similar: list(f.similar), added: f.added || new Date().toISOString().slice(0, 10),
    parentGuide: f.children ? { children: f.children, age: f.age.trim(), reason: f.reason.trim(), concerns: list(f.concerns) } : null,
    learning: list(f.learning), watchFor: list(f.watchFor), historicalImportance: f.historicalImportance.trim(),
  };
}

export default function MovieForm() {
  const { id: paramId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const movies = useSelector(selectMovies);
  const busy = useSelector((s) => s.catalogue.busy);
  const editing = paramId ? movies.find((m) => m.id === paramId) : null;
  const [f, setF] = useState(() => toForm(editing));
  const [errors, setErrors] = useState([]);
  const [autoId, setAutoId] = useState(!editing);
  const [overwrite, setOverwrite] = useState(!editing); // TMDB prefill: new movies take everything; edits only fill blanks // new movies: the id follows title + year until you type your own
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const bind = (name) => ({ value: f[name], onChange: (e) => set({ [name]: e.target.value }) });

  if (paramId && !editing) return <div className="empty">Movie not found.</div>;

  const text = (name, label, props = {}) => (
    <label>{label}<input {...bind(name)} {...props} /></label>
  );
  const choose = (name, label, options, onChange = (v) => set({ [name]: v })) => (
    <label>{label}<Select label={label} value={f[name]} onChange={onChange} options={options} /></label>
  );

  /** Keep section and status consistent: upcoming needs a pre-release status, others are "released". */
  const changeSection = (section) =>
    set({ section, status: section === "upcoming" ? (f.status === "released" ? "announced" : f.status) : "released" });
  const setTitleYear = (patch) => setF((prev) => { const next = { ...prev, ...patch }; return autoId ? { ...next, id: idFor(next.title, next.year) } : next; });

  async function submit(e) {
    e.preventDefault();
    const movie = normalizeMovie(fromForm(f));
    const next = [...movies.filter((m) => m.id !== (editing?.id ?? "")), movie];
    const found = validateCatalogue(next).filter((msg) => msg.startsWith(`${movie.title || movie.id}:`));
    setErrors(found);
    if (found.length) return window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      await dispatch(saveMovie({ movie, previousId: editing?.id })).unwrap();
      dispatch(showToast("Saved"));
      navigate(`${base}/movies`);
    } catch (err) {
      setErrors([`Could not save: ${err.message}. If this says "permission", your Firestore rules or admin UID are not set up.`]);
    }
  }

  // Choosing "verified" stamps today as the check date (you can change it).
  const setOtt = (i, patch) =>
    set({ ott: f.ott.map((o, j) => (j === i ? { ...o, ...patch, ...(patch.s === "verified" && !o.checked && !patch.checked ? { checked: todayIso() } : {}) } : o)) });

  /** Merge a TMDB result (form-shaped strings) into the form. */
  function applyTmdb(patch) {
    const blank = (v) => v === "" || v == null || (Array.isArray(v) && v.length === 0);
    setF((prev) => {
      const next = { ...prev };
      for (const [key, value] of Object.entries(patch)) {
        if (key === "id" || blank(value)) continue;
        if (overwrite || blank(prev[key])) next[key] = value;
      }
      if (autoId) next.id = idFor(next.title, next.year);
      return next;
    });
    dispatch(showToast("Filled from TMDB. Review every field before saving."));
  }

  return (
    <>
      <h1>{editing ? "Edit movie" : "Add movie"}</h1>
      {errors.length > 0 && <div className="note warn" role="alert"><ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      <TmdbLookup onPick={applyTmdb} overwrite={overwrite} onOverwrite={setOverwrite} />
      <form className="af" onSubmit={submit}>
        <label>Title *<input value={f.title} required onChange={(e) => setTitleYear({ title: e.target.value })} /></label>
        <label>ID * (unique, e.g. title-year)<input value={f.id} required onChange={(e) => { setAutoId(false); set({ id: e.target.value }); }} /></label>
        {text("original", "Original title")}
        <label>Year *<input type="number" value={f.year} required onChange={(e) => setTitleYear({ year: e.target.value })} /></label>
        {choose("lang", "Language *", opts(LANGUAGE_NAMES))}
        {choose("category", "Category *", opts(CATEGORIES))}
        {choose("section", "Section *", Object.entries(SECTION_LABELS).map(([value, label]) => ({ value, label })), changeSection)}
        {choose("status", "Release status", STATUSES.map((v) => ({ value: v, label: STATUS_LABELS[v] })))}
        {text("releaseDate", "Release date (upcoming)", { type: "date" })}
        {choose("era", "Era", [{ value: "", label: "Automatic (from year)" }, ...Object.entries(ERA_LABELS).map(([value, label]) => ({ value, label }))])}
        {text("genres", "Genres * (comma separated)")}
        {text("duration", "Duration (minutes)", { type: "number" })}
        {text("country", "Country")}
        {text("director", "Director")}
        {text("cast", "Cast (comma separated)")}
        {text("imdb", "IMDb rating", { type: "number", step: "0.1", min: 0, max: 10 })}
        <label className="wide">Synopsis * (spoiler-free)<textarea rows={3} {...bind("synopsis")} required /></label>
        {text("why", "Why watch (one line)")}
        {text("trailer", "Trailer (YouTube link or 11-character ID)")}

        <ImageUpload label="Poster" kind="poster" value={f.poster} onChange={(poster) => set({ poster })} />
        <ImageUpload label="Backdrop (home carousel)" kind="backdrop" value={f.backdrop} onChange={(backdrop) => set({ backdrop })} />

        <fieldset className="wide"><legend>Where to watch (OTT)</legend>
          {f.ott.map((o, i) => (
            <div className="ott-row" key={i}>
              <Select label="Platform" value={o.p} onChange={(p) => setOtt(i, { p })} options={[{ value: "", label: "Platform…" }, ...opts(Object.keys(PLATFORMS))]} />
              <Select label="Status" value={o.s} onChange={(s) => setOtt(i, { s })} options={opts(OTT_STATUSES)} />
              <input placeholder="Movie page URL (optional)" value={o.web} onChange={(e) => setOtt(i, { web: e.target.value })} aria-label="Web link" />
              <div className="checked-cell">
                <input type="date" value={o.checked} onChange={(e) => setOtt(i, { checked: e.target.value })} aria-label="Last checked date" title="Last checked" />
                <button type="button" className="btn" onClick={() => setOtt(i, { checked: todayIso() })}>Today</button>
              </div>
              <button type="button" className="btn danger" onClick={() => set({ ott: f.ott.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => set({ ott: [...f.ott, { p: "", s: "unverified", web: "", app: "", checked: "" }] })}>＋ Add platform</button>
          <small className="mut"> Keep “unverified” until you have checked availability in India, and set the “last checked” date. Entries older than 90 days are dimmed on posters and listed on the Dashboard.</small>
        </fieldset>

        <fieldset className="wide"><legend>Parent guide</legend>
          <div className="af inner">
            {choose("children", "Child suitability", [{ value: "", label: "Not set" }, ...Object.entries(CHILD_LEVEL_INFO).map(([value, i]) => ({ value, label: i.label }))])}
            {text("age", "Minimum age (e.g. 13+)")}
            {text("reason", "Why")}
            {text("concerns", "Concerns (comma separated)")}
          </div>
        </fieldset>

        {text("learning", "What viewers learn (comma separated)")}
        {text("watchFor", "Watch for (comma separated)")}
        <label className="wide">Why it matters (historical importance)<textarea rows={2} {...bind("historicalImportance")} /></label>
        {text("collections", "Collections (comma separated)")}
        {text("similar", "Similar movie IDs (comma separated)")}
        {text("added", "Date added", { type: "date" })}

        <div className="wide checks">
          {[["featured", "Featured (home carousel)"], ["must", "Must watch"], ["gem", "Hidden gem"], ["trending", "Trending"]].map(([k, label]) => (
            <label key={k}><input type="checkbox" checked={f[k]} onChange={(e) => set({ [k]: e.target.checked })} /> {label}</label>
          ))}
        </div>
        <div className="wide row">
          <button className="btn pri" type="submit" disabled={busy}>{busy ? "Saving…" : "Save movie"}</button>
          <button className="btn" type="button" onClick={() => navigate(`${base}/movies`)}>Cancel</button>
        </div>
      </form>
    </>
  );
}
