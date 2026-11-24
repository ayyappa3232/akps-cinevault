/**
 * Which streaming badges to show on a movie poster (pure, so it is unit-tested).
 *
 * Honesty rules:
 *   verified    -> solid badge            (you checked it)
 *   unverified  -> dashed outline badge   (probably there, not confirmed)
 *   unavailable -> not shown
 *   no OTT data -> nothing shown at all   (we never imply availability we do not know)
 */
import { PLATFORMS } from "../config/constants";

export function ottBadges(movie, max = 3) {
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
    });
  }
  all.sort((a, b) => Number(b.verified) - Number(a.verified)); // confirmed ones first
  return { shown: all.slice(0, max), extra: Math.max(0, all.length - max), all };
}
