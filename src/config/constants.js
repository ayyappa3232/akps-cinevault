/**
 * Fixed vocabulary of the app. This is configuration, not movie data: movies themselves live in Firestore.
 */
export const SECTIONS = ["past", "streaming", "upcoming"];
export const SECTION_LABELS = { past: "Past", streaming: "Streaming now", upcoming: "Upcoming" };

export const STATUSES = ["released", "scheduled", "post-production", "in-production", "announced"];
export const STATUS_LABELS = {
  released: "Released",
  scheduled: "Scheduled",
  "post-production": "Post-production",
  "in-production": "In production",
  announced: "Announced",
};

export const ERAS = ["classic", "modern-classic", "recent", "current", "upcoming"];
export const ERA_LABELS = {
  classic: "Classic",
  "modern-classic": "Modern classic",
  recent: "Recent",
  current: "Current",
  upcoming: "Upcoming",
};

export const CHILD_LEVELS = ["safe", "with-parental-guidance", "not-recommended"];
/** Parent guide badge text and colour (ok = green, warn = amber, no = red). */
export const CHILD_LEVEL_INFO = {
  safe: { label: "Child-friendly", tone: "ok" },
  "with-parental-guidance": { label: "Parental guidance", tone: "warn" },
  "not-recommended": { label: "Not for children", tone: "no" },
};

export const CATEGORIES = ["Indian", "Hollywood", "Korean", "International", "Japanese", "Documentaries", "Animation"];

export const LANGUAGES = {
  en: "English", hi: "Hindi", te: "Telugu", ta: "Tamil", ml: "Malayalam", kn: "Kannada", bn: "Bengali",
  mr: "Marathi", pa: "Punjabi", ko: "Korean", ja: "Japanese", fr: "French", es: "Spanish", de: "German",
  it: "Italian", zh: "Chinese", th: "Thai", ru: "Russian", pt: "Portuguese", tr: "Turkish", fa: "Persian", ar: "Arabic",
};
export const LANGUAGE_NAMES = Object.values(LANGUAGES);

/**
 * OTT platforms. {q} in a URL is replaced by "<title> <year>". Add a platform here to make it selectable.
 * short = the letter(s) shown on movie posters, color = badge colour, darkText = use dark text on a light colour.
 */
export const PLATFORMS = {
  Netflix: { short: "N", color: "#e50914", web: "https://www.netflix.com/search?q={q}", app: "nflx://www.netflix.com/search?q={q}" },
  "Amazon Prime Video": { short: "A", color: "#00a8e1", web: "https://www.primevideo.com/search/?phrase={q}" },
  JioHotstar: { short: "J", color: "#3b6cff", web: "https://www.hotstar.com/in/search?q={q}" },
  ZEE5: { short: "Z", color: "#8e44d6", web: "https://www.zee5.com/search?q={q}" },
  "Sony LIV": { short: "S", color: "#ffc400", darkText: true, web: "https://www.sonyliv.com/search?searchTerm={q}" },
  Aha: { short: "ah", color: "#ff6a00", web: "https://www.aha.video/search?q={q}" },
  "Sun NXT": { short: "SN", color: "#e8501c", web: "https://www.sunnxt.com/search?q={q}" },
  "Apple TV+": { short: "tv", color: "#8a8a90", web: "https://tv.apple.com/in/search?term={q}" },
  "Lionsgate Play": { short: "LG", color: "#00a6a6", web: "https://www.lionsgateplay.com/" },
  Hoichoi: { short: "H", color: "#e6007e", web: "https://www.hoichoi.tv/" },
  ManoramaMAX: { short: "M", color: "#e22b2b", web: "https://www.manoramamax.com/" },
};
export const OTT_STATUSES = ["verified", "unverified", "unavailable"];
/** An OTT entry whose "checked" date is older than this many days is shown dimmed and listed for re-checking. */
export const OTT_STALE_DAYS = 90;
/** Public review limits (also enforced in firestore.rules). */
export const REVIEW_MAX_CHARS = 600;
export const NAME_MIN = 2;
export const NAME_MAX = 24;

/** Firestore documents are limited to 1 MiB; the dashboard warns when a shard passes this share of it. */
export const SHARD_LIMIT_BYTES = 1024 * 1024;
export const SHARD_WARN_RATIO = 0.8;
