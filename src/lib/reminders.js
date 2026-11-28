/**
 * Watch reminders for upcoming movies (pure).
 * A reminder is just a movie id in the visitor's `reminders` list (synced when signed in). The app cannot push
 * notifications while it is closed (that needs a server), so reminders surface in-app and via calendar (.ics) files.
 */
import { daysSince } from "./ott";

export const SOON_DAYS = 14;

/** { kind, days } where kind is tbd | later | soon | today | overdue | streaming | released. */
export function reminderState(movie, today = new Date()) {
  if (movie.section === "streaming") return { kind: "streaming" };
  if (movie.section === "past") return { kind: "released" };
  const since = daysSince(movie.releaseDate, today);
  if (since === null) return { kind: "tbd" };
  const days = -since; // days until release
  if (days < 0) return { kind: "overdue", days }; // date passed but the movie is still in Upcoming
  if (days === 0) return { kind: "today", days };
  return { kind: days <= SOON_DAYS ? "soon" : "later", days };
}

/** Worth showing on the Home page right now? */
export const isDue = (state) => ["soon", "today", "streaming", "released"].includes(state.kind);

export function reminderText(state) {
  switch (state.kind) {
    case "streaming": return "Now streaming";
    case "released": return "Now released";
    case "today": return "Releases today";
    case "soon": return `Releases in ${state.days} day${state.days === 1 ? "" : "s"}`;
    case "later": return `Releases in ${state.days} days`;
    case "overdue": return "Release date has passed";
    default: return "Release date not announced yet";
  }
}
