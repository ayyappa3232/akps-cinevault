import { ottBadges, ottLabel } from "../lib/ott";

/**
 * Small letter badges (N, A, Z …) in the corner of a poster.
 *   solid colour  = confirmed       dashed outline = not confirmed
 *   dimmed        = last checked more than 90 days ago (may be out of date)
 * Hover/long-press shows the full text incl. the last-checked date.
 */
export default function OttBadges({ movie }) {
  const { shown, extra, all } = ottBadges(movie);
  if (!all.length) return null; // no data: show nothing rather than guess
  const label = "Streaming on: " + all.map(ottLabel).join("; ");
  return (
    <span className="otts" role="img" aria-label={label} title={label}>
      {shown.map((b) => (
        <span
          key={b.name}
          className={`ottbadge ${b.verified ? "verified" : "unverified"} ${b.darkText ? "dark" : ""} ${b.state === "stale" ? "stale" : ""}`}
          style={{ "--c": b.color }}
        >
          {b.short}
        </span>
      ))}
      {extra > 0 && <span className="ottbadge more">+{extra}</span>}
    </span>
  );
}
