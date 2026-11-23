import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { compactMovie, normalizeMovie } from "../lib/catalogue";
import { validateMovie } from "../lib/validate";
import { importMovies } from "../store/catalogueSlice";
import { selectMovies } from "../store/selectors";
import { showToast } from "../store/uiSlice";

const FORMAT_EXAMPLE = `[
  {
    "section": "past",                 // past | streaming | upcoming  (required)
    "id": "mayabazar-1957",            // unique, letters/numbers/-/_
    "title": "Mayabazar",
    "year": 1957,
    "lang": "Telugu",                  // a language from the app's list
    "category": "Indian",
    "genres": ["Fantasy", "Mythology"],
    "synopsis": "Short, spoiler-free text.",
    "ott": [{ "p": "Netflix", "s": "unverified" }],   // required when section is "streaming"
    "status": "scheduled",             // upcoming only: scheduled | post-production | in-production | announced
    "releaseDate": "2027-03-25",       // optional
    "parentGuide": { "children": "safe", "age": "7+", "reason": "…", "concerns": [] },
    "learning": ["…"], "watchFor": ["…"], "historicalImportance": "…"
  }
]`;

function download(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function ImportExport() {
  const dispatch = useDispatch();
  const movies = useSelector(selectMovies);
  const busy = useSelector((s) => s.catalogue.busy);
  const file = useRef(null);
  const [mode, setMode] = useState("merge");
  const [report, setReport] = useState(null);

  function onFile(e) {
    const chosen = e.target.files[0];
    e.target.value = "";
    if (!chosen) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(reader.result);
        const rows = Array.isArray(json) ? json : json.movies;
        if (!Array.isArray(rows)) throw new Error('The file must be a JSON array, or an object like { "movies": [ … ] }.');
        const seen = new Set();
        const valid = [];
        const errors = [];
        rows.forEach((row, i) => {
          if (!row || typeof row !== "object") return errors.push(`Row ${i + 1}: not an object`);
          const clean = normalizeMovie(Object.fromEntries(Object.entries(row).filter(([k]) => !k.startsWith("_")))); // "_note" keys are ignored
          const problems = validateMovie(clean);
          if (clean.id && seen.has(clean.id)) problems.push(`${clean.title || clean.id}: duplicate id in this file`);
          seen.add(clean.id);
          if (problems.length) errors.push(...problems);
          else valid.push(clean);
        });
        setReport({ name: chosen.name, total: rows.length, valid, errors });
      } catch (err) {
        setReport({ name: chosen.name, total: 0, valid: [], errors: [`Could not read the file: ${err.message}`] });
      }
    };
    reader.readAsText(chosen);
  }

  async function run() {
    if (mode === "replace" && !confirm("Replace ALL movies with the contents of this file? Movies not in the file will be deleted.")) return;
    try {
      await dispatch(importMovies({ movies: report.valid, mode })).unwrap();
      dispatch(showToast(`Imported ${report.valid.length} movies`));
      setReport(null);
    } catch (err) {
      dispatch(showToast("Import failed: " + err.message));
    }
  }

  return (
    <>
      <h1>Import / Export</h1>

      <h2>1. Download a sample or template</h2>
      <div className="row">
        <a className="btn" href="/samples/cinevault-sample.json" download>Download sample (19 movies)</a>
        <a className="btn" href="/samples/cinevault-template.json" download>Download blank template</a>
      </div>
      <details style={{ marginTop: 16 }}><summary>Show the JSON format</summary><pre className="code">{FORMAT_EXAMPLE}</pre>
        <p className="mut">Comments are shown for explanation only; real JSON has none. Every movie needs a <code>section</code>. The full field list is in the README.</p></details>

      <h2>2. Import</h2>
      <div className="row">
        <button className="btn pri" onClick={() => file.current.click()}>Choose JSON file…</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={onFile} />
      </div>
      {report && (
        <div className="panel" style={{ marginTop: 16 }}>
          <p><b>{report.name}</b>: {report.total} rows · <span className="ok-text">{report.valid.length} valid</span> · {report.errors.length ? <span className="err">{report.errors.length} problem(s)</span> : "no problems"}</p>
          {report.errors.length > 0 && <ul className="err-list">{report.errors.slice(0, 40).map((m, i) => <li key={i}>{m}</li>)}</ul>}
          {report.valid.length > 0 && (
            <>
              <div className="row" role="radiogroup" aria-label="Import mode">
                <label><input type="radio" checked={mode === "merge"} onChange={() => setMode("merge")} /> Merge (add new, update same id)</label>
                <label><input type="radio" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace everything</label>
              </div>
              <p><button className="btn pri" disabled={busy} onClick={run}>{busy ? "Importing…" : `Import ${report.valid.length} valid movie${report.valid.length === 1 ? "" : "s"}${report.errors.length ? " (skip the rest)" : ""}`}</button></p>
            </>
          )}
        </div>
      )}

      <h2>3. Export a backup</h2>
      <p className="mut">The free Spark plan has no automatic backups. Export after every editing session; the file can be imported again as-is.</p>
      <button className="btn" disabled={!movies.length} onClick={() => download(`cinevault-export-${new Date().toISOString().slice(0, 10)}.json`, movies.map((m) => ({ section: m.section, ...compactMovie(m) })))}>
        Export all {movies.length} movies
      </button>
    </>
  );
}
