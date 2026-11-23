import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Poster from "../components/Poster";
import Select from "../components/Select";
import { SECTION_LABELS, STATUS_LABELS } from "../config/constants";
import { env } from "../config/env";
import { deleteMovie } from "../store/catalogueSlice";
import { selectMovies } from "../store/selectors";
import { showToast } from "../store/uiSlice";

const base = `/${env.adminPath}`;

export default function MoviesAdmin() {
  const dispatch = useDispatch();
  const movies = useSelector(selectMovies);
  const busy = useSelector((s) => s.catalogue.busy);
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const rows = movies
    .filter((m) => (!section || m.section === section) && (!q || `${m.title} ${m.lang} ${m.director}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => a.title.localeCompare(b.title));

  async function remove(movie) {
    if (!confirm(`Delete "${movie.title}"? This cannot be undone.`)) return;
    try {
      await dispatch(deleteMovie(movie.id)).unwrap();
      dispatch(showToast("Deleted"));
    } catch (e) {
      dispatch(showToast("Delete failed: " + (e.message || "unknown error")));
    }
  }

  return (
    <>
      <h1>Movies</h1>
      <div className="toolbar">
        <Link className="btn pri" to={`${base}/movies/new`}>＋ Add movie</Link>
        <input type="search" placeholder={`Filter ${movies.length} movies…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter movies" />
        <div style={{ minWidth: 180 }}>
          <Select label="Section" value={section} onChange={setSection}
            options={[{ value: "", label: "All sections" }, ...Object.entries(SECTION_LABELS).map(([value, label]) => ({ value, label }))]} />
        </div>
      </div>
      <div className="mlist">
        {rows.map((m) => (
          <div className="mrow" key={m.id}>
            <div className="mth"><Poster movie={m} /></div>
            <div className="mi">
              <b>{m.title}</b>
              <small>{m.year} · {m.lang} · {SECTION_LABELS[m.section]}{m.section === "upcoming" ? ` (${STATUS_LABELS[m.status]})` : ""}</small>
            </div>
            <div className="ma">
              <Link className="btn" to={`${base}/movies/${m.id}`}>Edit</Link>
              <button className="btn danger" disabled={busy} onClick={() => remove(m)}>Delete</button>
            </div>
          </div>
        ))}
        {!rows.length && <div className="empty">{movies.length ? "No matches." : "No movies yet. Add one or import the sample JSON."}</div>}
      </div>
    </>
  );
}
