import { useState } from "react";
import { fetchTmdbDetails, searchTmdb, tmdbToForm } from "../lib/tmdb";

const KEY_STORAGE = "cv_tmdb_key";

/**
 * "Fill from TMDB": search a title, click a result, and the movie form is prefilled (title, year, language, genres,
 * runtime, director, cast, synopsis, poster/backdrop, trailer and Indian streaming platforms).
 * The TMDB key is typed here and kept only in THIS browser (localStorage); it is never part of the built site.
 * Free key: themoviedb.org -> Settings -> API.
 */
export default function TmdbLookup({ onPick, overwrite, onOverwrite }) {
  const [key, setKey] = useState(() => localStorage.getItem(KEY_STORAGE) || "");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [state, setState] = useState({ busy: false, error: "" });

  const saveKey = (value) => {
    setKey(value);
    try { localStorage.setItem(KEY_STORAGE, value.trim()); } catch { /* ignore */ }
  };

  async function search(e) {
    e.preventDefault();
    if (!key.trim() || !query.trim()) return;
    setState({ busy: true, error: "" });
    try {
      const found = await searchTmdb(query.trim(), key.trim());
      setResults(found);
      setState({ busy: false, error: found.length ? "" : "No results. Try the original title." });
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  }

  async function pick(result) {
    setState({ busy: true, error: "" });
    try {
      onPick(tmdbToForm(await fetchTmdbDetails(result.id, key.trim())));
      setResults([]);
      setState({ busy: false, error: "" });
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  }

  return (
    <details className="tmdb" open>
      <summary>✨ Fill from TMDB (optional)</summary>
      <form className="tmdb-body" onSubmit={search}>
        <label>TMDB API key (stored only in this browser)
          <input type="password" autoComplete="off" value={key} placeholder="Paste your free TMDB key" onChange={(e) => saveKey(e.target.value)} />
        </label>
        <div className="tmdb-row">
          <input value={query} placeholder="Search a movie title…" aria-label="Search TMDB" onChange={(e) => setQuery(e.target.value)} />
          <button className="btn pri" type="submit" disabled={state.busy || !key.trim() || !query.trim()}>{state.busy ? "Working…" : "Search"}</button>
        </div>
        <label className="check"><input type="checkbox" checked={overwrite} onChange={(e) => onOverwrite(e.target.checked)} /> Overwrite fields that already have a value</label>
        {state.error && <small className="err" role="alert">{state.error}</small>}
        {results.length > 0 && (
          <ul className="tmdb-results">
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" className="tmdb-item" onClick={() => pick(r)}>
                  {r.poster ? <img src={r.poster} alt="" /> : <span className="tmdb-noimg" />}
                  <span><b>{r.title}</b><small>{r.year || "—"} · {r.lang || "?"}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <small className="mut">Data from TMDB. Streaming availability by JustWatch via TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Imported platforms are marked “unverified”; review everything before saving.</small>
      </form>
    </details>
  );
}
