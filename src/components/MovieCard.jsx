import { useSelector } from "react-redux";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { useListToggle } from "../hooks/useListToggle";
import OttBadges from "./OttBadges";
import Poster from "./Poster";

export default function MovieCard({ movie }) {
  const toggle = useListToggle();
  const { open } = useMovieDialog();
  const inWatchlist = useSelector((s) => s.user.watchlist.includes(movie.id));
  return (
    <article className="card">
      <button className="open" onClick={() => open(movie.id)} aria-label={`Open ${movie.title}`}>
        <Poster movie={movie} />
        {movie.imdb ? <span className="pill">★ {Number(movie.imdb).toFixed(1)}</span> : null}
        <OttBadges movie={movie} />
      </button>
      <button
        className={`q ${inWatchlist ? "on" : ""}`}
        onClick={() => toggle("watchlist", movie.id)}
        aria-label="Toggle watchlist"
        title="Watchlist"
      >
        {inWatchlist ? "✓" : "＋"}
      </button>
      <div className="t">
        <b>{movie.title}</b>
        <small>
          {movie.year || ""} · {movie.lang}
          {movie.section === "upcoming" && <span className="src up"> Upcoming</span>}
        </small>
      </div>
    </article>
  );
}

export function Grid({ movies, empty = "Nothing here yet." }) {
  if (!movies.length) return <div className="empty">{empty}</div>;
  return (
    <div className="grid">
      {movies.map((m) => (
        <MovieCard key={m.id} movie={m} />
      ))}
    </div>
  );
}
