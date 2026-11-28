import { useMemo } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { SECTION_LABELS, SECTIONS, SHARD_LIMIT_BYTES, SHARD_WARN_RATIO } from "../config/constants";
import { env } from "../config/env";
import { groupIntoShards, shardBytes } from "../lib/catalogue";
import { staleOttEntries } from "../lib/ott";
import { validateCatalogue } from "../lib/validate";
import { selectMovies } from "../store/selectors";

const base = `/${env.adminPath}`;

export default function Dashboard() {
  const movies = useSelector(selectMovies);
  const version = useSelector((s) => s.catalogue.version);
  const issues = useMemo(() => validateCatalogue(movies), [movies]);
  const stale = useMemo(() => staleOttEntries(movies), [movies]);
  const shards = useMemo(
    () => Object.entries(groupIntoShards(movies)).map(([id, s]) => ({ id, count: s.movies.length, bytes: shardBytes(s) })).sort((a, b) => b.bytes - a.bytes),
    [movies],
  );
  return (
    <>
      <h1>Dashboard</h1>
      <div className="tiles">
        <div className="tile"><b>{movies.length}</b><small>movies total</small></div>
        {SECTIONS.map((s) => <div className="tile" key={s}><b>{movies.filter((m) => m.section === s).length}</b><small>{SECTION_LABELS[s]}</small></div>)}
        <div className="tile"><b>{version}</b><small>catalogue version</small></div>
      </div>
      <p><Link className="btn pri" to={`${base}/movies/new`}>＋ Add a movie</Link> <Link className="btn" to={`${base}/import`}>Import JSON</Link></p>

      <h2>Data health</h2>
      {issues.length ? <div className="note warn"><ul>{issues.slice(0, 20).map((i) => <li key={i}>{i}</li>)}</ul></div> : <div className="note">No problems found.</div>}

      <h2>OTT listings to re-check</h2>
      <p className="mut">Streaming info changes. These entries were last checked more than 90 days ago, or are marked verified without a date.</p>
      {stale.length ? (
        <table>
          <thead><tr><th>Movie</th><th>Platform</th><th>Status</th><th>Last checked</th><th /></tr></thead>
          <tbody>
            {stale.slice(0, 30).map(({ movie, option, ageDays }) => (
              <tr key={`${movie.id}-${option.p}`}>
                <td>{movie.title}</td><td>{option.p}</td><td>{option.s || "unverified"}</td>
                <td>{option.checked ? `${option.checked} (${ageDays} days ago)` : "never"}</td>
                <td><Link className="btn" to={`${base}/movies/${movie.id}`}>Re-check</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="note">All OTT listings were checked recently.</div>}

      <h2>Storage (Firestore documents)</h2>
      <p className="mut">Movies are stored in one document per section and language. Firestore allows 1 MiB per document; split a very large language by section if a bar turns red.</p>
      <table>
        <thead><tr><th>Document</th><th>Movies</th><th>Size</th><th style={{ width: "40%" }}>Of 1 MiB limit</th></tr></thead>
        <tbody>
          {shards.map((s) => {
            const ratio = s.bytes / SHARD_LIMIT_BYTES;
            return (
              <tr key={s.id}><td><code>{s.id}</code></td><td>{s.count}</td><td>{(s.bytes / 1024).toFixed(1)} KB</td>
                <td><div className="meter"><i className={ratio > SHARD_WARN_RATIO ? "hot" : ""} style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div></td></tr>
            );
          })}
          {!shards.length && <tr><td colSpan={4}>No movies yet. Add one or import the sample file.</td></tr>}
        </tbody>
      </table>

      <h2>Free-plan limits (Spark)</h2>
      <ul className="points">
        <li>Firestore: 50,000 reads and 20,000 writes per day, 1 GiB stored. Visitors cost about 1 read each once the catalogue is cached in their browser.</li>
        <li>No automatic backups on Spark. Use <b>Import / Export → Export</b> regularly and keep the file safe.</li>
      </ul>
    </>
  );
}
