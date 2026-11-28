import { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Carousel from "../components/Carousel";
import Rail from "../components/Rail";
import RemindersStrip from "../components/RemindersStrip";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { becauseYouLiked, movieOfTheDay, pickedForYou } from "../lib/reco";
import { selectMovies } from "../store/selectors";
import { resetFilters, setFilter } from "../store/uiSlice";

export default function Home() {
  const movies = useSelector(selectMovies);
  const user = useSelector((s) => s.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { open } = useMovieDialog();

  const view = useMemo(() => {
    const featured = movies.filter((m) => m.featured);
    const slides = (featured.length ? featured : [...movies].sort((a, b) => (b.imdb || 0) - (a.imdb || 0))).slice(0, 6);
    return {
      slides,
      today: movieOfTheDay(movies),
      genres: [...new Set(movies.flatMap((m) => m.genres))].sort(),
      picked: pickedForYou(movies, user, 10),
      because: becauseYouLiked(movies, user),
    };
  }, [movies, user]);

  if (!movies.length) {
    return (
      <div className="empty">
        <h2>The collection is being prepared</h2>
        <p>No movies have been added yet. Please check back soon.</p>
      </div>
    );
  }
  const by = (test) => movies.filter(test);
  const browseGenre = (genre) => { dispatch(resetFilters()); dispatch(setFilter({ genre })); navigate("/all"); };

  return (
    <>
      <Carousel movies={view.slides} todayId={view.today?.id} />
      <RemindersStrip />
      <p className="today">Today’s pick: <button className="link" onClick={() => open(view.today.id)}>{view.today.title}</button></p>
      <div className="chips" aria-label="Browse by genre">
        {view.genres.map((g) => <button key={g} className="chip" onClick={() => browseGenre(g)}>{g}</button>)}
      </div>
      <Rail title="Picked for you" movies={view.picked} />
      {view.because.map((b) => <Rail key={b.seed.id} title={`Since you liked ${b.seed.title}`} movies={b.movies} />)}
      <Rail title="Streaming now" link="/streaming" movies={by((m) => m.section === "streaming")} />
      <Rail title="Coming soon" link="/upcoming" movies={by((m) => m.section === "upcoming")} />
      <Rail title="Must watch" link="/must-watch" movies={by((m) => m.must)} />
      <Rail title="Hidden gems" link="/hidden-gems" movies={by((m) => m.gem)} />
      <Rail title="Trending" link="/trending" movies={by((m) => m.trending)} />
    </>
  );
}
