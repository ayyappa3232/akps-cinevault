/**
 * TMDB helpers for the admin "Fill from TMDB" tool. The API key is typed by the admin and kept in THAT browser only
 * (localStorage), never in the built site. Mapping functions are pure and unit-tested; fetching is a thin wrapper.
 * Data: TMDB. Streaming availability: JustWatch via TMDB (https://www.themoviedb.org).
 */
import { LANGUAGES } from "../config/constants";
import { idFor } from "./catalogue";

const IMG = "https://image.tmdb.org/t/p/";
const INDIAN = ["hi", "te", "ta", "ml", "kn", "bn", "mr", "pa"];

/** Map TMDB provider names ("Disney Plus Hotstar") to our platform keys; unknown providers return null. */
export function platformFromTmdb(name) {
  const s = String(name || "").toLowerCase();
  if (s.includes("netflix")) return "Netflix";
  if (s.includes("amazon") || s.includes("prime")) return "Amazon Prime Video";
  if (s.includes("hotstar")) return "JioHotstar";
  if (s.includes("zee")) return "ZEE5";
  if (s.includes("sony")) return "Sony LIV";
  if (/^aha/.test(s)) return "Aha";
  if (s.includes("sun nxt")) return "Sun NXT";
  if (s.includes("apple tv")) return "Apple TV+";
  if (s.includes("lionsgate")) return "Lionsgate Play";
  if (s.includes("hoichoi")) return "Hoichoi";
  if (s.includes("manorama")) return "ManoramaMAX";
  return null;
}

export function categoryFor(languageCode, genres) {
  if (genres.includes("Documentary")) return "Documentaries";
  if (genres.includes("Animation")) return "Animation";
  if (INDIAN.includes(languageCode)) return "Indian";
  if (languageCode === "en") return "Hollywood";
  if (languageCode === "ko") return "Korean";
  if (languageCode === "ja") return "Japanese";
  return "International";
}

const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const COUNTRIES = { "United States of America": "USA", "United Kingdom": "UK" };

/**
 * TMDB movie details (with credits, videos, watch/providers appended) -> the admin form's string fields.
 * Section: future release date -> upcoming; else on an Indian flatrate provider -> streaming; else past.
 * OTT entries are "unverified" with today's date as "checked" (it is third-party data, you can upgrade it).
 */
export function tmdbToForm(d, today = new Date()) {
  const todayIso = isoDate(today);
  const genres = (d.genres || []).map((g) => (g.name === "Science Fiction" ? "Sci-Fi" : g.name === "TV Movie" ? null : g.name)).filter(Boolean);
  const release = /^\d{4}-\d{2}-\d{2}$/.test(d.release_date || "") ? d.release_date : "";
  const year = release ? release.slice(0, 4) : "";
  const seen = new Set();
  const ott = (d["watch/providers"]?.results?.IN?.flatrate || [])
    .map((p) => platformFromTmdb(p.provider_name))
    .filter((name) => name && !seen.has(name) && seen.add(name))
    .map((p) => ({ p, s: "unverified", web: "", app: "", checked: todayIso }));
  const future = !!release && release > todayIso;
  const videos = (d.videos?.results || []).filter((v) => v.site === "YouTube");
  const trailer = videos.find((v) => v.type === "Trailer" && v.official) || videos.find((v) => v.type === "Trailer") || videos[0];
  const country = d.production_countries?.[0]?.name || "";

  return {
    title: d.title || "",
    original: d.original_title && d.original_title !== d.title ? d.original_title : "",
    year,
    id: idFor(d.title, year),
    lang: LANGUAGES[d.original_language] || "",
    category: categoryFor(d.original_language, genres),
    genres: genres.join(", "),
    duration: d.runtime ? String(d.runtime) : "",
    country: COUNTRIES[country] || country,
    director: (d.credits?.crew || []).find((c) => c.job === "Director")?.name || "",
    cast: (d.credits?.cast || []).slice(0, 5).map((c) => c.name).join(", "),
    synopsis: d.overview || "",
    poster: d.poster_path ? `${IMG}w500${d.poster_path}` : "",
    backdrop: d.backdrop_path ? `${IMG}w1280${d.backdrop_path}` : "",
    trailer: trailer?.key || "",
    section: future ? "upcoming" : ott.length ? "streaming" : "past",
    status: future ? "scheduled" : "released",
    releaseDate: future ? release : "",
    ott,
  };
}

/* ------------------------------ network ------------------------------ */

async function request(path, params, key) {
  const url = new URL("https://api.themoviedb.org/3" + path);
  Object.entries(params || {}).forEach(([k, v]) => v !== "" && v != null && url.searchParams.set(k, v));
  const headers = {};
  if (key.length > 40) headers.Authorization = `Bearer ${key}`; // v4 read-access token
  else url.searchParams.set("api_key", key); // v3 key
  const response = await fetch(url, { headers });
  if (response.status === 401) throw new Error("TMDB rejected the key.");
  if (!response.ok) throw new Error(`TMDB error ${response.status}`);
  return response.json();
}

export async function searchTmdb(query, key) {
  const data = await request("/search/movie", { query, include_adult: "false" }, key);
  return (data.results || []).slice(0, 8).map((r) => ({
    id: r.id, title: r.title, year: (r.release_date || "").slice(0, 4), lang: LANGUAGES[r.original_language] || r.original_language,
    poster: r.poster_path ? `${IMG}w92${r.poster_path}` : "",
  }));
}

export const fetchTmdbDetails = (id, key) => request(`/movie/${id}`, { append_to_response: "credits,videos,watch/providers" }, key);
