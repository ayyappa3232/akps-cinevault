import { useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { compactMovie } from "../lib/catalogue";
import { analyzeImport, parseImportText, selectImport } from "../lib/importer";
import { importMovies } from "../store/catalogueSlice";
import { selectMovies } from "../store/selectors";
import { showToast } from "../store/uiSlice";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const FORMAT_EXAMPLE = `[
  {
    "section": "past",                 // past | streaming | upcoming  (required)
    "id": "mayabazar-1957",            // unique: letters, numbers, - and _
    "title": "Mayabazar",
    "year": 1957,
    "lang": "Telugu",
    "category": "Indian",
    "genres": ["Fantasy", "Mythology"],
    "synopsis": "Short, spoiler-free text.",
    "ott": [{ "p": "Netflix", "s": "unverified" }],   // required when section is "streaming"
    "status": "scheduled",             // upcoming only
    "releaseDate": "2027-03-25",       // optional
    "parentGuide": { "children": "safe", "age": "7+", "reason": "…", "concerns": [] }
  }
]`;

function download(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const STATUS_TEXT = {
  update: "Same id already exists: importing will REPLACE it",
  similar: "Same title and year as an existing movie with a different id: importing would create a DUPLICATE",
};

export default function ImportExport() {
  const dispatch = useDispatch();
  const movies = useSelector(selectMovies);
  const busy = useSelector((s) => s.catalogue.busy);
  const fileInput = useRef(null);
  const [batch, setBatch] = useState([]); // [{ source, rows }] from files and pasted text; you can add several
  const [problems, setProblems] = useState([]); // unreadable files / bad JSON
  const [pasted, setPasted] = useState("");
  const [dragging, setDragging] = useState(false);
  const [mode, setMode] = useState("merge"); // merge | replace
  const [choice, setChoice] = useState("all"); // all | newOnly (what to do about duplicates)

  const analysis = useMemo(
    () => (batch.length ? analyzeImport(batch.flatMap((b) => b.rows), movies) : null),
    [batch, movies],
  );

  /** Read several files at once; each becomes one entry in the batch. */
  async function addFiles(fileList) {
    const next = [];
    const bad = [];
    for (const file of Array.from(fileList)) {
      if (!/\.json$/i.test(file.name) && file.type !== "application/json") { bad.push(`${file.name}: not a .json file`); continue; }
      if (file.size > MAX_FILE_BYTES) { bad.push(`${file.name}: larger than 2 MB`); continue; }
      try {
        next.push({ source: file.name, rows: parseImportText(await file.text()) });
      } catch (error) {
        bad.push(`${file.name}: ${error.message}`);
      }
    }
    setBatch((prev) => [...prev, ...next]);
    setProblems(bad);
  }

  function addPasted() {
    try {
      const rows = parseImportText(pasted);
      setBatch((prev) => [...prev, { source: "pasted JSON", rows }]);
      setProblems([]);
      setPasted("");
    } catch (error) {
      setProblems([`Pasted text: ${error.message}`]);
    }
  }

  const duplicates = analysis ? analysis.counts.update + analysis.counts.similar : 0;
  const toImport = analysis ? (mode === "replace" ? selectImport(analysis.items, "all") : selectImport(analysis.items, choice)) : [];

  async function run() {
    const lines = [];
    if (mode === "replace") lines.push(`Replace the ENTIRE catalogue with these ${toImport.length} movies? Everything not in your import will be deleted.`);
    else if (choice === "all" && duplicates) {
      lines.push(`Duplicates found:\n• ${analysis.counts.update} existing movie(s) will be overwritten\n• ${analysis.counts.similar} look like duplicates and will be added as separate entries\n\nContinue anyway?`);
    }
    if (lines.length && !confirm(lines.join("\n"))) return;
    try {
      await dispatch(importMovies({ movies: toImport, mode })).unwrap();
      dispatch(showToast(`Imported ${toImport.length} movie${toImport.length === 1 ? "" : "s"}`));
      setBatch([]);
      setProblems([]);
    } catch (error) {
      dispatch(showToast("Import failed: " + error.message));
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
      <details style={{ marginTop: 16 }}>
        <summary>Show the JSON format</summary>
        <pre className="code">{FORMAT_EXAMPLE}</pre>
        <p className="mut">Comments are for explanation only; real JSON has none. You can import an array of movies, <code>{`{ "movies": [ … ] }`}</code>, a single movie object, or several files at once.</p>
      </details>

      <h2>2. Add your JSON</h2>
      <div
        className={`dropzone ${dragging ? "over" : ""}`}
        role="button"
        tabIndex={0}
        aria-label="Drop JSON files here or press Enter to choose files"
        onClick={() => fileInput.current.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), fileInput.current.click())}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
      >
        <b>Drag &amp; drop JSON files here</b>
        <span>or click to choose one or more files</span>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />

      <label className="paste">
        …or paste JSON text
        <textarea rows={6} spellCheck={false} placeholder='[ { "section": "past", "id": "…", "title": "…" } ]' value={pasted} onChange={(e) => setPasted(e.target.value)} />
      </label>
      <div className="row">
        <button className="btn pri" disabled={!pasted.trim()} onClick={addPasted}>Add pasted JSON</button>
        {batch.length > 0 && <button className="btn" onClick={() => { setBatch([]); setProblems([]); }}>Clear everything added</button>}
      </div>

      {problems.length > 0 && <div className="note warn" role="alert"><ul>{problems.map((m, i) => <li key={i}>{m}</li>)}</ul></div>}

      {analysis && (
        <div className="panel" style={{ marginTop: 20 }}>
          <div className="achips">
            {batch.map((b, i) => (
              <button key={i} className="achip" onClick={() => setBatch(batch.filter((_, j) => j !== i))} aria-label={`Remove ${b.source}`}>
                {b.source} · {b.rows.length} ✕
              </button>
            ))}
          </div>
          <p>
            <b>{analysis.total}</b> entries · <span className="ok-text">{analysis.items.length} valid</span>
            {analysis.errors.length > 0 && <> · <span className="err">{analysis.errors.length} problem(s)</span></>}
          </p>
          {analysis.errors.length > 0 && (
            <details open><summary>Problems (these entries are skipped)</summary>
              <ul className="err-list">{analysis.errors.slice(0, 40).map((m, i) => <li key={i}>{m}</li>)}</ul></details>
          )}

          <div className="counts">
            <span className="badge ok">{analysis.counts.new} new</span>
            <span className={`badge ${analysis.counts.update ? "warn" : ""}`}>{analysis.counts.update} will replace existing</span>
            <span className={`badge ${analysis.counts.similar ? "no" : ""}`}>{analysis.counts.similar} possible duplicates</span>
          </div>

          {duplicates > 0 && mode === "merge" && (
            <div className="note warn dup" role="alert">
              <b>⚠ Duplicates found. Check before importing.</b>
              <ul className="dup-list">
                {analysis.items.filter((i) => i.status !== "new").slice(0, 30).map((i) => (
                  <li key={i.movie.id}>
                    <b>{i.movie.title}</b> ({i.movie.year}) <span className="mut">id “{i.movie.id}”</span>
                    <br /><small>{STATUS_TEXT[i.status]}: <i>{i.existing.title} ({i.existing.year}, id “{i.existing.id}”)</i>{i.note ? ` · ${i.note}` : ""}</small>
                  </li>
                ))}
              </ul>
              <div className="row" role="radiogroup" aria-label="What to do with duplicates">
                <label><input type="radio" name="dup" checked={choice === "newOnly"} onChange={() => setChoice("newOnly")} /> Import only the new movies (skip duplicates)</label>
                <label><input type="radio" name="dup" checked={choice === "all"} onChange={() => setChoice("all")} /> Import everything anyway</label>
              </div>
            </div>
          )}
          {analysis.items.some((i) => i.note && i.status === "new") && (
            <p className="mut">ℹ {analysis.items.filter((i) => i.note && i.status === "new").length} movie(s) share a title with an existing movie from a different year (probably remakes), so they will be added normally.</p>
          )}

          <div className="row" role="radiogroup" aria-label="Import mode">
            <label><input type="radio" name="mode" checked={mode === "merge"} onChange={() => setMode("merge")} /> Merge into the catalogue</label>
            <label><input type="radio" name="mode" checked={mode === "replace"} onChange={() => setMode("replace")} /> Replace everything</label>
          </div>
          <p>
            <button className="btn pri" disabled={busy || !toImport.length} onClick={run}>
              {busy ? "Importing…" : `Import ${toImport.length} movie${toImport.length === 1 ? "" : "s"}${duplicates && mode === "merge" && choice === "all" ? " (with duplicates)" : ""}`}
            </button>
          </p>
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
