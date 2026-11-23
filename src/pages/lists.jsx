/** Simple list pages: a title, a one-line intro and a grid. Each wrapper picks which movies to show. */
import { useSelector } from "react-redux";
import { Grid } from "../components/MovieCard";
import { STATUSES, STATUS_LABELS } from "../config/constants";
import { selectListMovies, selectMovies } from "../store/selectors";
import { clearHistory } from "../store/userSlice";
import { useDispatch } from "react-redux";

function ListPage({ title, intro, movies, empty }) {
  return (
    <>
      <h1>{title}</h1>
      {intro && <p className="mut">{intro}</p>}
      <Grid movies={movies} empty={empty} />
    </>
  );
}
const flagged = (key) => (s) => selectMovies(s).filter((m) => m[key]);

export const Trending = () => <ListPage title="Trending" movies={useSelector(flagged("trending"))} empty="Nothing is trending right now." />;
export const MustWatch = () => <ListPage title="Must Watch" movies={useSelector(flagged("must"))} empty="No must-watch titles yet." />;
export const HiddenGems = () => <ListPage title="Hidden Gems" movies={useSelector(flagged("gem"))} empty="No hidden gems yet." />;
export const Streaming = () => (
  <ListPage title="Streaming Now" intro="Movies currently available on an Indian OTT platform."
    movies={useSelector((s) => selectMovies(s).filter((m) => m.section === "streaming"))} empty="Nothing is listed as streaming yet." />
);
export const Watchlist = () => <ListPage title="Watchlist" intro="Saved on this device only." movies={useSelector(selectListMovies("watchlist"))} empty="Use ＋ on any movie to save it here." />;
export const Watched = () => <ListPage title="Watched" intro="Saved on this device only." movies={useSelector(selectListMovies("watched"))} empty="Mark movies as watched to see them here." />;
export const Favourites = () => <ListPage title="Favourites" intro="Saved on this device only." movies={useSelector(selectListMovies("favs"))} empty="Tap ♥ on a movie to add it here." />;

export function Recent() {
  const dispatch = useDispatch();
  return (
    <>
      <ListPage title="Recently Viewed" movies={useSelector(selectListMovies("history"))} empty="Movies you open appear here." />
      <p><button className="btn" onClick={() => dispatch(clearHistory())}>Clear history</button></p>
    </>
  );
}

/** Upcoming movies grouped by release status, soonest first. */
export function Upcoming() {
  const upcoming = useSelector((s) => selectMovies(s).filter((m) => m.section === "upcoming"));
  const byDate = (a, b) => (a.releaseDate || "9999").localeCompare(b.releaseDate || "9999") || a.title.localeCompare(b.title);
  const groups = STATUSES.filter((st) => st !== "released")
    .map((st) => ({ st, list: upcoming.filter((m) => m.status === st).sort(byDate) }))
    .filter((g) => g.list.length);
  return (
    <>
      <h1>Upcoming</h1>
      <p className="mut">Announced and scheduled releases.</p>
      {groups.length ? groups.map(({ st, list }) => (
        <section key={st}><div className="sec"><h2>{STATUS_LABELS[st]}</h2></div><Grid movies={list} /></section>
      )) : <div className="empty">No upcoming movies yet.</div>}
    </>
  );
}
