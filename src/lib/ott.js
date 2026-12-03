/**
 * Streaming badges for posters (pure, unit-tested).
 *
 * Honesty rules:
 *   verified    -> solid badge            (you checked it)
 *   unverified  -> dashed outline badge   (probably there, not confirmed)
 *   unavailable -> not shown
 *   no OTT data -> nothing shown at all   (we never imply availability we do not know)
 * Freshness: each OTT entry may carry `checked: "YYYY-MM-DD"`. Older than OTT_STALE_DAYS (90) -> "stale" (dimmed).
 */
import { OTT_STALE_DAYS, PLATFORMS } from "../config/constants";

const DAY_MS = 86400000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Whole days from an ISO date to today (positive = in the past). null when the date is missing/invalid. */
export function daysSince(isoDate, today = new Date()) {
  if (!ISO_DATE.test(isoDate || "")) return null;
  const then = Date.parse(isoDate + "T00:00:00Z");
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((now - then) / DAY_MS);
}

/** { ageDays, state } where state is "fresh" | "stale" | "unknown" (no date recorded). */
export function ottFreshness(option, today = new Date()) {
  const ageDays = daysSince(option.checked, today);
  return { ageDays, state: ageDays === null ? "unknown" : ageDays > OTT_STALE_DAYS ? "stale" : "fresh" };
}

export function ottBadges(movie, max = 3, today = new Date()) {
  const seen = new Set();
  const all = [];
  for (const o of movie.ott || []) {
    if (o.s === "unavailable" || !o.p || seen.has(o.p)) continue;
    seen.add(o.p);
    const meta = PLATFORMS[o.p] || {};
    all.push({
      name: o.p,
      short: meta.short || String(o.p).charAt(0).toUpperCase(),
      color: meta.color || "#6b6b75",
      darkText: !!meta.darkText,
      verified: o.s === "verified",
      checked: o.checked || "",
      ...ottFreshness(o, today),
    });
  }
  // confirmed + fresh first, then confirmed but old, then unconfirmed
  const rank = (b) => (b.verified ? 0 : 2) + (b.state === "stale" ? 1 : 0);
  all.sort((a, b) => rank(a) - rank(b));
  return { shown: all.slice(0, max), extra: Math.max(0, all.length - max), all };
}

/** Human text for a tooltip: "Netflix: confirmed, checked 12 Nov 2026 (may be out of date)". */
export function ottLabel(badge) {
  const when = badge.checked
    ? `, checked ${new Date(badge.checked + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`
    : "";
  return `${badge.name}: ${badge.verified ? "confirmed" : "not confirmed"}${when}${badge.state === "stale" ? " (may be out of date)" : ""}`;
}

/** Entries that need a re-check: dated more than 90 days ago, or marked verified with no date. Oldest first. */
export function staleOttEntries(movies, today = new Date()) {
  const rows = [];
  for (const movie of movies) {
    for (const option of movie.ott || []) {
      if (option.s === "unavailable") continue;
      const f = ottFreshness(option, today);
      if (f.state === "stale" || (option.s === "verified" && f.state === "unknown")) rows.push({ movie, option, ...f });
    }
  }
  return rows.sort((a, b) => (b.ageDays ?? Infinity) - (a.ageDays ?? Infinity));
}

/** Key identifying one OTT entry in lists/selections: "<movieId>|<platform>". */
export const ottKey = (movie, option) => `${movie.id}|${option.p}`;

/** Returns a new movie list where the chosen OTT entries have `checked` set to `date`. Pure. */
export function markChecked(movies, keys, date) {
  const wanted = new Set(keys);
  return movies.map((movie) =>
    (movie.ott || []).some((o) => wanted.has(ottKey(movie, o)))
      ? { ...movie, ott: movie.ott.map((o) => (wanted.has(ottKey(movie, o)) ? { ...o, checked: date } : o)) }
      : movie,
  );
}
