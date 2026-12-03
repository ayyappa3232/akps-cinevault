import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Poster from "../components/Poster";
import { SHARD_LIMIT_BYTES, SHARD_WARN_RATIO } from "../config/constants";
import { env } from "../config/env";
import { catalogueStats } from "../lib/adminStats";
import { groupIntoShards, shardBytes } from "../lib/catalogue";
import { staleOttEntries } from "../lib/ott";
import { validateCatalogue } from "../lib/validate";
import { markOttChecked } from "../store/catalogueSlice";
import { selectMovies } from "../store/selectors";
import { showToast } from "../store/uiSlice";
import { BarList, Donut, StackedBar } from "./charts";
import RecheckList from "./RecheckList";

const base = `/${env.adminPath}`;
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

export default function Dashboard() {
  const dispatch = useDispatch();
  const movies = useSelector(selectMovies);
  const version = useSelector((s) => s.catalogue.version);
  const busy = useSelector((s) => s.catalogue.busy);
  const email = useSelector((s) => s.auth.user?.email) || "";
  const [allShards, setAllShards] = useState(false);

  const stats = useMemo(() => catalogueStats(movies), [movies]);
  const issues = useMemo(() => validateCatalogue(movies), [movies]);
  const stale = useMemo(() => staleOttEntries(movies), [movies]);
  const shards = useMemo(
    () => Object.entries(groupIntoShards(movies)).map(([id, s]) => ({ id, count: s.movies.length, bytes: shardBytes(s) })).sort((a, b) => b.bytes - a.bytes),
    [movies],
  );
  const totalBytes = shards.reduce((sum, s) => sum + s.bytes, 0);
  const biggest = shards[0];
  const biggestRatio = biggest ? biggest.bytes / SHARD_LIMIT_BYTES : 0;
  const attention = issues.length + stale.length;

  async function markChecked(keys) {
    try {
      await dispatch(markOttChecked({ keys, date: todayIso() })).unwrap();
      dispatch(showToast(`Marked ${keys.length} listing${keys.length === 1 ? "" : "s"} as checked today`));
    } catch (error) {
      dispatch(showToast("Could not save: " + error.message));
    }
  }

  return (
    <>
      <header className="dash-head">
        <div>
          <p className="eyebrow">{greeting()}{email ? `, ${email.split("@")[0]}` : ""}</p>
          <h1>Dashboard</h1>
          <p className="mut">{stats.total} movies · {stats.byLanguage.length} languages · catalogue version {version}</p>
        </div>
        <div className="row">
          <Link className="btn pri" to={`${base}/movies/new`}>＋ Add movie</Link>
          <Link className="btn" to={`${base}/import`}>Import JSON</Link>
        </div>
      </header>

      <div className="kpis">
        <section className="kpi">
          <span className="kpi-label">Movies</span>
          <b className="kpi-value">{stats.total}</b>
          <StackedBar segments={stats.bySection} />
        </section>
        <section className="kpi">
          <span className="kpi-label">Languages</span>
          <b className="kpi-value">{stats.byLanguage.length}</b>
          <span className="kpi-sub">{stats.byLanguage[0] ? `Most movies: ${stats.byLanguage[0].label} (${stats.byLanguage[0].value})` : "No movies yet"}</span>
          <span className="kpi-sub">{stats.byCategory.length} categories</span>
        </section>
        <a className={`kpi attention ${attention ? "warn" : "ok"}`} href="#attention">
          <span className="kpi-label">Needs attention</span>
          <b className="kpi-value">{attention}</b>
          <span className="kpi-sub">{issues.length} data issue{issues.length === 1 ? "" : "s"} · {stale.length} OTT to re-check</span>
          <span className="kpi-sub">{attention ? "Review below ↓" : "All good ✓"}</span>
        </a>
        <section className="kpi">
          <span className="kpi-label">Storage</span>
          <b className="kpi-value">{Math.round(biggestRatio * 100)}%</b>
          <div className="meter"><i className={biggestRatio > SHARD_WARN_RATIO ? "hot" : ""} style={{ width: `${Math.min(100, biggestRatio * 100)}%` }} /></div>
          <span className="kpi-sub">fullest document{biggest ? ` (${biggest.id})` : ""} · {kb(totalBytes)} in {shards.length} docs</span>
        </section>
      </div>

      <div className="dash-grid">
        <section className="dcard">
          <h2>Movies by language</h2>
          {stats.byLanguage.length ? <BarList rows={stats.byLanguage} /> : <p className="mut">Nothing yet.</p>}
        </section>
        <section className="dcard">
          <h2>By section</h2>
          <div className="donut-wrap">
            <Donut segments={stats.bySection} total={stats.total} />
            <ul className="legend vertical">
              {stats.bySection.map((s) => <li key={s.key}><i style={{ background: s.color }} />{s.label} <b>{s.value}</b></li>)}
            </ul>
          </div>
          <h3>By category</h3>
          <BarList rows={stats.byCategory} color="#7fb3ff" max={5} />
        </section>
      </div>

      {stats.recent.length > 0 && (
        <section className="dcard">
          <h2>Recently added</h2>
          <div className="rail mini">
            {stats.recent.map((m) => (
              <Link key={m.id} className="mini-card" to={`${base}/movies/${m.id}`}>
                <Poster movie={m} />
                <b>{m.title}</b><small>{m.year} · {m.lang}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="dcard" id="attention">
        <h2>Needs attention</h2>
        <h3>Data health</h3>
        {issues.length
          ? <div className="note warn"><ul>{issues.slice(0, 12).map((i) => <li key={i}>{i}</li>)}{issues.length > 12 && <li>…and {issues.length - 12} more</li>}</ul></div>
          : <div className="note ok-note">✓ No data problems found.</div>}
        <h3>OTT listings to re-check <span className="count-pill">{stale.length}</span></h3>
        <p className="mut">Streaming info changes. These were last checked more than 90 days ago, or are marked verified without a date.</p>
        {stale.length
          ? <RecheckList entries={stale} busy={busy} onMarkChecked={markChecked} />
          : <div className="note ok-note">✓ All streaming listings were checked recently.</div>}
      </section>

      <section className="dcard">
        <h2>Storage <small className="mut">(Firestore documents, 1 MiB each)</small></h2>
        <div className="shards">
          {(allShards ? shards : shards.slice(0, 6)).map((s) => {
            const ratio = s.bytes / SHARD_LIMIT_BYTES;
            return (
              <div className="shard" key={s.id}>
                <code>{s.id}</code>
                <span className="mut">{s.count} movies · {kb(s.bytes)}</span>
                <div className="meter"><i className={ratio > SHARD_WARN_RATIO ? "hot" : ""} style={{ width: `${Math.max(2, Math.min(100, ratio * 100))}%` }} /></div>
              </div>
            );
          })}
        </div>
        {shards.length > 6 && <button className="btn" onClick={() => setAllShards(!allShards)}>{allShards ? "Show fewer" : `Show all ${shards.length} documents`}</button>}
        {!shards.length && <p className="mut">No movies yet. Add one or import the sample file.</p>}
        <ul className="points" style={{ marginTop: 18 }}>
          <li>Free plan (Spark): 50,000 reads and 20,000 writes per day, 1 GiB stored. Visitors cost about 1 read each once the catalogue is cached in their browser.</li>
          <li>No automatic backups on Spark. Use <b>Import / Export → Export</b> regularly and keep the file safe.</li>
        </ul>
      </section>
    </>
  );
}
