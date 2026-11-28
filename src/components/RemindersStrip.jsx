import { useSelector } from "react-redux";
import { useListToggle } from "../hooks/useListToggle";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { ottBadges } from "../lib/ott";
import { isDue, reminderState, reminderText } from "../lib/reminders";
import { selectMovies } from "../store/selectors";

/** The sentence for one reminder, e.g. "Releases in 5 days" or "Now streaming on Netflix, ZEE5". */
export function reminderLine(movie) {
  const state = reminderState(movie);
  const where = state.kind === "streaming" ? ottBadges(movie).all.map((b) => b.name).join(", ") : "";
  return { state, text: reminderText(state) + (where ? ` on ${where}` : "") };
}

/** Home banner: only reminders that matter now (release within 14 days, or the movie is out / streaming). */
export default function RemindersStrip() {
  const movies = useSelector(selectMovies);
  const ids = useSelector((s) => s.user.reminders);
  const toggle = useListToggle();
  const { open } = useMovieDialog();

  const rows = ids
    .map((id) => movies.find((m) => m.id === id))
    .filter(Boolean)
    .map((movie) => ({ movie, ...reminderLine(movie) }))
    .filter((r) => isDue(r.state));
  if (!rows.length) return null;

  return (
    <section className="reminders" aria-label="Your reminders">
      <h2>🔔 Your reminders</h2>
      {rows.map(({ movie, text, state }) => (
        <div className={`rem ${state.kind}`} key={movie.id}>
          <div><b>{movie.title}</b><small>{text}</small></div>
          <div className="row">
            <button className="btn" onClick={() => open(movie.id)}>View</button>
            <button className="btn" onClick={() => toggle("reminders", movie.id)} aria-label={`Remove reminder for ${movie.title}`}>✕</button>
          </div>
        </div>
      ))}
    </section>
  );
}
