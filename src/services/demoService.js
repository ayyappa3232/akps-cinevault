/**
 * Demo implementation: same API as firebaseService but everything stays in THIS browser (localStorage).
 * Enabled with VITE_DEMO=true. Any email + a password of 6+ characters signs in. The email
 * admin@demo.local is the demo ADMIN; every other email is an ordinary visitor.
 */
import { ratingDelta } from "../lib/userSync";

const DB_KEY = "cv_demo_db";
const USER_KEY = "cv_demo_user";
const CLOUD_KEY = "cv_demo_cloud"; // { uid: { watchlist, watched, favs, reviews } }
const RATINGS_KEY = "cv_demo_ratings"; // { movieId: { sum, count } }
const listeners = new Set();

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/* ------------------------------ catalogue ------------------------------ */
export async function loadCatalogue() {
  const db = read(DB_KEY, { version: 0, shards: {} });
  return { version: db.version, movies: Object.values(db.shards).flatMap((s) => s.movies.map((m) => ({ ...m, section: s.section }))) };
}
export async function writeShards(changes) {
  const db = read(DB_KEY, { version: 0, shards: {} });
  for (const [id, shard] of Object.entries(changes)) {
    if (shard) db.shards[id] = shard;
    else delete db.shards[id];
  }
  db.version += 1;
  write(DB_KEY, db);
}

/* --------------------------------- auth -------------------------------- */
const currentUser = () => read(USER_KEY, null);
const notify = () => listeners.forEach((cb) => cb(currentUser()));
const invalid = () => Object.assign(new Error("demo"), { code: "auth/invalid-credential" });

function signIn(email, password) {
  if (!email || String(password).length < 6) throw invalid();
  const clean = email.trim().toLowerCase();
  const user = { uid: clean === "admin@demo.local" ? "demo-admin" : `demo-${clean}`, email: clean };
  write(USER_KEY, user);
  notify();
  return user;
}
export const login = async (email, password) => signIn(email, password);
export const register = async (email, password) => signIn(email, password);
export const loginGoogle = async () => signIn("google.user@demo.local", "demo-google");
export const resetPassword = async () => {};
export async function logout() {
  localStorage.removeItem(USER_KEY);
  notify();
}
export function onAuth(callback) {
  listeners.add(callback);
  callback(currentUser());
  return () => listeners.delete(callback);
}

/* ------------------------ visitor data (needs login) ------------------------ */
export async function loadUserData(uid) {
  return read(CLOUD_KEY, {})[uid] || null;
}
export async function saveUserLists(uid, lists) {
  const all = read(CLOUD_KEY, {});
  all[uid] = { ...(all[uid] || { reviews: {} }), ...lists };
  write(CLOUD_KEY, all);
}
export async function loadRating(movieId) {
  return read(RATINGS_KEY, {})[movieId] || null;
}
export async function saveRating(uid, movieId, rating, review) {
  const all = read(CLOUD_KEY, {});
  const mine = all[uid] || { watchlist: [], watched: [], favs: [], reviews: {} };
  const before = mine.reviews?.[movieId]?.rating || 0;
  mine.reviews = { ...(mine.reviews || {}) };
  if (rating > 0) mine.reviews[movieId] = { rating, review: review || "" };
  else delete mine.reviews[movieId];
  all[uid] = mine;
  write(CLOUD_KEY, all);
  const ratings = read(RATINGS_KEY, {});
  ratings[movieId] = ratingDelta(ratings[movieId], before, rating);
  write(RATINGS_KEY, ratings);
}
