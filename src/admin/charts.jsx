/** Tiny dependency-free charts for the dashboard (CSS and SVG only). */

/** One horizontal bar made of coloured segments, with a legend. segments: [{ label, value, color }] */
export function StackedBar({ segments }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  return (
    <>
      <div className="stackbar" role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
        {segments.filter((s) => s.value > 0).map((s) => <i key={s.label} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />)}
      </div>
      <ul className="legend">
        {segments.map((s) => <li key={s.label}><i style={{ background: s.color }} />{s.label} <b>{s.value}</b></li>)}
      </ul>
    </>
  );
}

/** Ranked horizontal bars. rows: [{ label, value }] */
export function BarList({ rows, color = "var(--gold)", max = 8 }) {
  const shown = rows.slice(0, max);
  const top = Math.max(1, ...shown.map((r) => r.value));
  return (
    <ul className="barlist">
      {shown.map((r) => (
        <li key={r.label}>
          <span className="bl-label">{r.label}</span>
          <span className="bl-track"><i style={{ width: `${(r.value / top) * 100}%`, background: color }} /></span>
          <b>{r.value}</b>
        </li>
      ))}
      {rows.length > max && <li className="mut bl-more">+ {rows.length - max} more</li>}
    </ul>
  );
}

/** Donut chart with the total in the middle. segments: [{ label, value, color }] */
export function Donut({ segments, total, caption = "movies" }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg className="donut" viewBox="0 0 140 140" role="img" aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#1b1b1f" strokeWidth="16" />
      {total > 0 &&
        segments.filter((s) => s.value > 0).map((s) => {
          const length = (s.value / total) * circumference;
          const circle = (
            <circle key={s.label} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="16" strokeLinecap="butt"
              strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
          );
          offset += length;
          return circle;
        })}
      <text x="70" y="68" textAnchor="middle" className="donut-n">{total}</text>
      <text x="70" y="88" textAnchor="middle" className="donut-c">{caption}</text>
    </svg>
  );
}
