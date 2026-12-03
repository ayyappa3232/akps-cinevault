/** Numbers for the admin dashboard (pure, unit-tested). */
import { SECTION_LABELS, SECTIONS } from "../config/constants";

/** Colours for the three sections (used by the stacked bar, donut and legend). */
export const SECTION_COLORS = { past: "#d4af37", streaming: "#7ad08a", upcoming: "#7fb3ff" };

export function catalogueStats(movies) {
  const tally = (pick) => {
    const counts = {};
    movies.forEach((m) => [].concat(pick(m)).filter(Boolean).forEach((k) => (counts[k] = (counts[k] || 0) + 1)));
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, value]) => ({ label, value }));
  };
  return {
    total: movies.length,
    bySection: SECTIONS.map((key) => ({
      key, label: SECTION_LABELS[key], color: SECTION_COLORS[key], value: movies.filter((m) => m.section === key).length,
    })),
    byLanguage: tally((m) => m.lang),
    byCategory: tally((m) => m.category),
    recent: [...movies].sort((a, b) => (b.added || "").localeCompare(a.added || "") || a.title.localeCompare(b.title)).slice(0, 8),
  };
}
