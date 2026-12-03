import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PLATFORMS } from "../config/constants";
import { env } from "../config/env";
import { ottKey } from "../lib/ott";

const base = `/${env.adminPath}`;
const PAGE = 10;

/**
 * OTT entries that need a re-check, with checkboxes and a bulk "mark as checked today" action.
 * Use the bulk action only for entries you have confirmed are still correct: it records today as the check date.
 */
export default function RecheckList({ entries, busy, onMarkChecked }) {
  const [selected, setSelected] = useState(() => new Set());
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(0, PAGE);
  const keys = useMemo(() => entries.map((e) => ottKey(e.movie, e.option)), [entries]);

  const toggle = (key) => setSelected((prev) => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  const allSelected = keys.length > 0 && keys.every((k) => selected.has(k));

  async function apply() {
    const chosen = keys.filter((k) => selected.has(k));
    if (!chosen.length) return;
    if (!confirm(`Record today as the last-checked date for ${chosen.length} listing${chosen.length === 1 ? "" : "s"}?\n\nOnly do this if you have confirmed they are still correct.`)) return;
    await onMarkChecked(chosen);
    setSelected(new Set());
  }

  return (
    <div className="recheck">
      <div className="rc-bar">
        <label className="check"><input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(keys))} /> Select all {entries.length}</label>
        <button className="btn pri" disabled={busy || !selected.size} onClick={apply}>
          {busy ? "Saving…" : selected.size ? `Mark ${selected.size} as checked today` : "Mark as checked today"}
        </button>
      </div>
      <ul>
        {shown.map(({ movie, option, ageDays }) => {
          const key = ottKey(movie, option);
          const meta = PLATFORMS[option.p] || {};
          return (
            <li key={key} className="rc-row">
              <input type="checkbox" checked={selected.has(key)} onChange={() => toggle(key)} aria-label={`Select ${movie.title} on ${option.p}`} />
              <span className={`ottbadge verified ${meta.darkText ? "dark" : ""}`} style={{ "--c": meta.color || "#6b6b75" }} title={option.p}>{meta.short || option.p[0]}</span>
              <span className="rc-main"><b>{movie.title}</b><small className="mut">{option.p} · {option.s || "unverified"}</small></span>
              <span className={`age ${ageDays === null ? "never" : "old"}`}>{ageDays === null ? "never checked" : `${ageDays} days ago`}</span>
              <Link className="btn" to={`${base}/movies/${movie.id}`}>Edit</Link>
            </li>
          );
        })}
      </ul>
      {entries.length > PAGE && (
        <button className="btn" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${entries.length}`}</button>
      )}
    </div>
  );
}
