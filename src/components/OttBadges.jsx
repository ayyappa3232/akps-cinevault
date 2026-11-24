import { ottBadges } from "../lib/ott";

/** Small letter badges (N, A, Z …) in the corner of a poster: solid = confirmed, dashed outline = not confirmed. */
export default function OttBadges({ movie }) {
  const { shown, extra, all } = ottBadges(movie);
  if (!all.length) return null; // no data: show nothing rather than guess
  const label = "Streaming on " + all.map((b) => `${b.name}${b.verified ? "" : " (not confirmed)"}`).join(", ");
  return (
    <span className="otts" role="img" aria-label={label} title={label}>
      {shown.map((b) => (
        <span key={b.name} className={`ottbadge ${b.verified ? "verified" : "unverified"} ${b.darkText ? "dark" : ""}`} style={{ "--c": b.color }}>
          {b.short}
        </span>
      ))}
      {extra > 0 && <span className="ottbadge more">+{extra}</span>}
    </span>
  );
}
