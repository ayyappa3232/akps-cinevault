/** OTT Explorer, Collections, Statistics, Settings and Compare. */
import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Grid } from "../components/MovieCard";
import { reminderLine } from "../components/RemindersStrip";
import { useListToggle } from "../hooks/useListToggle";
import { useMovieDialog } from "../hooks/useMovieDialog";
import Rail from "../components/Rail";
import { PLATFORMS } from "../config/constants";
import { selectMovies } from "../store/selectors";
import { logout } from "../store/authSlice";
import { clearCompare, openAuth, showToast } from "../store/uiSlice";
import { isValidBackup, restore, wipeLists } from "../store/userSlice";

export function OttExplorer() {
  const movies = useSelector(selectMovies);
  const [platform, setPlatform] = useState("");
  const count = (p) => movies.filter((m) => m.ott.some((o) => o.p === p)).length;
  return (
    <>
      <h1>OTT Explorer</h1>
      <p className="mut">Pick a platform to see which movies are listed there for India.</p>
      <div className="tiles">
        {Object.keys(PLATFORMS).map((p) => (
          <button key={p} className={`tile ${platform === p ? "on" : ""}`} onClick={() => setPlatform(platform === p ? "" : p)}>
            <b>{p}</b><small>{count(p)} movie{count(p) === 1 ? "" : "s"}</small>
          </button>
        ))}
      </div>
      {platform ? (
        <><div className="sec"><h2>{platform}</h2></div><Grid movies={movies.filter((m) => m.ott.some((o) => o.p === platform))} empty="No movies listed for this platform yet." /></>
      ) : <div className="empty" style={{ marginTop: 28 }}>Choose a platform above.</div>}
    </>
  );
}

export function Collections() {
  const movies = useSelector(selectMovies);
  const names = [...new Set(movies.flatMap((m) => m.collections))].sort();
  return (
    <>
      <h1>Collections</h1>
      {names.length ? names.map((n) => <Rail key={n} title={n} movies={movies.filter((m) => m.collections.includes(n))} />) : <div className="empty">No collections yet.</div>}
    </>
  );
}

/** All of the visitor's reminders, soonest first, with how far away each release is. */
export function Reminders() {
  const movies = useSelector(selectMovies);
  const ids = useSelector((s) => s.user.reminders);
  const toggle = useListToggle();
  const { open } = useMovieDialog();
  const rows = ids.map((id) => movies.find((m) => m.id === id)).filter(Boolean)
    .map((movie) => ({ movie, ...reminderLine(movie) }))
    .sort((a, b) => (a.movie.releaseDate || "9999").localeCompare(b.movie.releaseDate || "9999"));
  return (
    <>
      <h1>Reminders</h1>
      <p className="mut">Movies you asked to be reminded about. The app shows them on the Home page when the release is near, and you can add the date to your calendar from the movie’s details.</p>
      {rows.length ? (
        <div className="mlist">
          {rows.map(({ movie, text }) => (
            <div className="mrow" key={movie.id}>
              <div className="mi"><b>{movie.title}</b><small>{movie.releaseDate ? `${movie.releaseDate} · ` : ""}{text}</small></div>
              <div className="ma">
                <button className="btn" onClick={() => open(movie.id)}>View</button>
                <button className="btn danger" onClick={() => toggle("reminders", movie.id)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      ) : <div className="empty">No reminders yet. Open an upcoming movie and tap 🔔 Remind me.</div>}
    </>
  );
}

export function Stats() {
  const movies = useSelector(selectMovies);
  const user = useSelector((s) => s.user);
  const watched = user.watched.map((id) => movies.find((m) => m.id === id)).filter(Boolean);
  const ratings = Object.values(user.reviews).map((r) => r.rating).filter(Boolean);
  const average = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "–";
  const hours = (watched.reduce((s, m) => s + (m.duration || 0), 0) / 60).toFixed(1);
  const tally = (pick) => {
    const o = {};
    watched.forEach((m) => [].concat(pick(m)).forEach((k) => (o[k] = (o[k] || 0) + 1)));
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
  const chart = (title, rows) => rows.length > 0 && (
    <>
      <h2>{title}</h2>
      <div className="chart">{rows.map(([k, v]) => <div key={k}><span>{k}</span><i style={{ width: `${(v / rows[0][1]) * 60}%` }} />{v}</div>)}</div>
    </>
  );
  return (
    <>
      <h1>Statistics</h1>
      <p>Catalogue {movies.length} · Watched {watched.length} · Watchlist {user.watchlist.length} · Favourites {user.favs.length} · Reviews {Object.keys(user.reviews).length}<br />Average rating {average}/5 · Hours watched {hours}</p>
      {chart("By category", tally((m) => m.category))}
      {chart("By genre", tally((m) => m.genres))}
      {chart("By language", tally((m) => m.lang))}
      {!watched.length && <div className="empty">Mark movies as watched to see analytics.</div>}
    </>
  );
}

export function Settings() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.user);
  const account = useSelector((s) => s.auth.user);
  const file = useRef(null);
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify({ app: "cinevault", v: 2, date: new Date().toISOString(), data: { watchlist: user.watchlist, watched: user.watched, favs: user.favs, reminders: user.reminders, history: user.history } }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "cinevault-backup.json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importBackup = (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 5e6) return dispatch(showToast("File too large"));
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(reader.result);
        if (json.app !== "cinevault" || !isValidBackup(json.data)) throw new Error("bad");
        dispatch(restore(json.data));
        dispatch(showToast("Backup restored"));
      } catch {
        dispatch(showToast("Invalid backup file"));
      }
    };
    reader.readAsText(f);
  };
  return (
    <>
      <h1>Settings</h1>
      <h2>Account</h2>
      {account ? (
        <>
          <p>Signed in as <b>{account.email}</b>. Your watchlist, watched list, favourites and ratings sync across your devices.</p>
          <button className="btn" onClick={() => dispatch(logout()).then(() => dispatch(showToast("Signed out")))}>Sign out</button>
        </>
      ) : (
        <>
          <p>Without an account your watchlist, watched list and favourites are saved on this device only, and ratings are not available. Sign in to sync across devices and to rate movies.</p>
          <button className="btn pri" onClick={() => dispatch(openAuth("Sign in to sync your lists and rate movies."))}>Sign in or create an account</button>
        </>
      )}
      <h2>Your data</h2>
      <p>Export a copy of your lists and history. Importing a backup replaces the lists on this device{account ? " (and then syncs to your account)" : ""}.</p>
      <div className="row">
        <button className="btn pri" onClick={exportBackup}>Export backup (JSON)</button>
        <button className="btn" onClick={() => file.current.click()}>Import backup</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={importBackup} />
      </div>
      <h2>Danger zone</h2>
      <button className="btn danger" onClick={() => confirm(`Erase your watchlist, watched list, favourites and history${account ? " (also in your account)" : " on this device"}? Ratings are not affected.`) && dispatch(wipeLists())}>Erase my lists and history</button>
      <h2>Shortcuts</h2>
      <p>/ search · r random movie · Esc closes a movie</p>
    </>
  );
}

export function Compare() {
  const dispatch = useDispatch();
  const ids = useSelector((s) => s.ui.compare);
  const movies = useSelector(selectMovies);
  const reviews = useSelector((s) => s.user.reviews);
  const list = ids.map((id) => movies.find((m) => m.id === id)).filter(Boolean);
  if (list.length < 2) return <><h1>Compare</h1><div className="empty">Add at least two movies using ⇄ Compare in a movie’s details.</div></>;
  const rows = [
    ["Year", (m) => m.year], ["IMDb", (m) => m.imdb || "–"], ["My rating", (m) => reviews[m.id]?.rating || "–"], ["Language", (m) => m.lang],
    ["Genres", (m) => m.genres.join(", ")], ["Runtime", (m) => (m.duration ? `${m.duration} min` : "–")], ["Director", (m) => m.director || "–"],
    ["Where to watch", (m) => m.ott.map((o) => o.p).join(", ") || "–"],
  ];
  return (
    <>
      <h1>Compare</h1>
      <table>
        <thead><tr><th />{list.map((m) => <th key={m.id}>{m.title}</th>)}</tr></thead>
        <tbody>{rows.map(([label, get]) => <tr key={label}><th>{label}</th>{list.map((m) => <td key={m.id}>{get(m)}</td>)}</tr>)}</tbody>
      </table>
      <p><button className="btn" onClick={() => dispatch(clearCompare())}>Clear</button></p>
    </>
  );
}

export const NotFound = () => (
  <><h1>Page not found</h1><div className="empty">That page does not exist. <Link to="/">Go home</Link></div></>
);
