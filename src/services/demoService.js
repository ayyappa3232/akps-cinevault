/**
 * Demo implementation: same API as firebaseService but everything stays in THIS browser (localStorage).
 * Enabled with VITE_DEMO=true. Any email + a password of 6+ characters signs in.
 *   admin@demo.local        -> the demo ADMIN
 *   anything@unverified.test -> a visitor whose email is NOT verified yet (to try the verification flow)
 *   every other email       -> an ordinary, verified visitor
 */
import { ratingDelta } from "../lib/userSync";

const DB_KEY = "cv_demo_db";
const USER_KEY = "cv_demo_user";
const CLOUD_KEY = "cv_demo_cloud"; // { uid: { watchlist, watched, favs, reminders, reviews, displayName } }
const RATINGS_KEY = "cv_demo_ratings"; // { movieId: { sum, count } }
const REVIEWS_KEY = "cv_demo_reviews"; // { movieId: { uid: { name, rating, text, at } } }
const listeners = new Set();

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const denied = () => Object.assign(new Error("permission-denied"), { code: "permission-denied" });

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
  const user = { uid: clean === "admin@demo.local" ? "demo-admin" : `demo-${clean}`, email: clean, emailVerified: !clean.endsWith("@unverified.test") };
  write(USER_KEY, user);
  notify();
  return user;
}
export const login = async (email, password) => signIn(email, password);
export const register = async (email, password) => signIn(email, password);
export const loginGoogle = async () => signIn("google.user@demo.local", "demo-google");
export const resetPassword = async () => {};
export const resendVerification = async () => {};
/** Simulates "I clicked the link in the email". */
export async function refreshUser() {
  const user = currentUser();
  if (!user) return null;
  write(USER_KEY, { ...user, emailVerified: true });
  notify();
  return currentUser();
}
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
export async function saveRating(uid, movieId, rating, review, options = {}) {
  if (!currentUser()?.emailVerified) throw denied(); // mirrors the rules: rating needs a verified email
  const all = read(CLOUD_KEY, {});
  const mine = all[uid] || { watchlist: [], watched: [], favs: [], reminders: [], reviews: {} };
  const before = mine.reviews?.[movieId]?.rating || 0;
  const text = (review || "").trim();
  const publish = rating > 0 && !!options.publish && text.length > 0 && !!options.name;
  mine.reviews = { ...(mine.reviews || {}) };
  if (rating > 0) mine.reviews[movieId] = { rating, review: review || "", public: publish };
  else delete mine.reviews[movieId];
  if (options.name) mine.displayName = options.name;
  all[uid] = mine;
  write(CLOUD_KEY, all);

  const ratings = read(RATINGS_KEY, {});
  ratings[movieId] = ratingDelta(ratings[movieId], before, rating);
  write(RATINGS_KEY, ratings);

  const reviews = read(REVIEWS_KEY, {});
  reviews[movieId] = { ...(reviews[movieId] || {}) };
  if (publish) reviews[movieId][uid] = { name: options.name, rating, text, at: Date.now() };
  else delete reviews[movieId][uid];
  write(REVIEWS_KEY, reviews);
}
export async function loadReviews(movieId, { after = 0, pageSize = 10 } = {}) {
  const all = Object.entries(read(REVIEWS_KEY, {})[movieId] || {})
    .map(([uid, x]) => ({ uid, ...x }))
    .sort((a, b) => b.at - a.at);
  const items = all.slice(after || 0, (after || 0) + pageSize);
  const next = (after || 0) + items.length;
  return { items, cursor: next, done: next >= all.length };
}
export async function deleteReview(movieId, uid) {
  const reviews = read(REVIEWS_KEY, {});
  if (reviews[movieId]) delete reviews[movieId][uid];
  write(REVIEWS_KEY, reviews);
}
