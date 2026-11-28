/** Build an .ics calendar file (all-day event on the release date, with a reminder one day before). Pure. */
const escapeText = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

const nextDay = (iso) => new Date(Date.parse(iso + "T00:00:00Z") + 86400000).toISOString().slice(0, 10).replace(/-/g, "");

/** Returns the file text, or null when the movie has no valid releaseDate. */
export function buildIcs(movie, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(movie.releaseDate || "")) return null;
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//CineVault//Release reminders//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${movie.id}@cinevault`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${movie.releaseDate.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${nextDay(movie.releaseDate)}`,
      `SUMMARY:${escapeText(`Release: ${movie.title}`)}`,
      `DESCRIPTION:${escapeText(`${movie.title} (${movie.lang}) is scheduled for release.`)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(`${movie.title} releases tomorrow`)}`,
      "TRIGGER:-P1D",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n") + "\r\n"
  );
}
