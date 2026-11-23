/**
 * Firebase implementation of the data service (Auth + Firestore). Loaded lazily, see services/index.js.
 *
 * FIRESTORE LAYOUT
 *   meta/catalogue            { version, updatedAt }                      bumped on every admin write
 *   catalogue/<shardId>       { section, lang, count, movies[], updatedAt }   e.g. past__telugu   (public read, admin write)
 *   users/<uid>               { watchlist[], watched[], favs[], reviews{}, updatedAt }            (that user only)
 *   ratings/<movieId>         { sum, count }                              community average = sum / count (public read)
 *
 * READ COST (Spark = 50,000 reads/day): the catalogue costs a visitor 1 read when their browser cache is current.
 * A signed-in visitor adds 1 read per session (their user doc); opening a movie adds 1 read (its rating doc).
 */
import { initializeApp } from "firebase/app";
import {
  collection, doc, getDoc, getDocs, getFirestore, increment, runTransaction, serverTimestamp, setDoc, writeBatch,
} from "firebase/firestore";
import { env } from "../config/env";
import { ratingDelta } from "../lib/userSync";

const CACHE_KEY = "cv_catalogue_cache";
let app;
const getApp = () => (app ??= initializeApp(env.firebase));
const db = () => getFirestore(getApp());

/** Auth code is downloaded after first paint (see Layout); it is a separate chunk. */
let authApi;
const auth = () => (authApi ??= import("firebase/auth").then((mod) => ({ mod, auth: mod.getAuth(getApp()) })));

const readCache = () => {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY));
  } catch {
    return null;
  }
};
const writeCache = (value) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the site still works without the cache */
  }
};
const flatten = (shards) =>
  Object.values(shards).flatMap((shard) => (shard.movies || []).map((movie) => ({ ...movie, section: shard.section })));

/* ------------------------------ catalogue ------------------------------ */

/** Returns { version, movies }. `force` skips the browser cache (the admin always forces). */
export async function loadCatalogue({ force = false } = {}) {
  const meta = await getDoc(doc(db(), "meta", "catalogue"));
  if (!meta.exists()) return { version: 0, movies: [] }; // nothing published yet
  const version = meta.data().version || 0;

  const cached = readCache();
  if (!force && cached && cached.version === version) return { version, movies: flatten(cached.shards) };

  const snapshot = await getDocs(collection(db(), "catalogue"));
  const shards = {};
  snapshot.forEach((d) => (shards[d.id] = d.data()));
  writeCache({ version, shards });
  return { version, movies: flatten(shards) };
}

/** Admin only (rules). One atomic batch: write/delete the changed shards and bump the version. */
export async function writeShards(changes) {
  const batch = writeBatch(db());
  for (const [id, shard] of Object.entries(changes)) {
    const ref = doc(db(), "catalogue", id);
    if (shard) {
      batch.set(ref, {
        section: shard.section, lang: shard.lang, count: shard.movies.length, movies: shard.movies,
        updatedAt: serverTimestamp(),
      });
    } else batch.delete(ref);
  }
  batch.set(doc(db(), "meta", "catalogue"), { version: increment(1), updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
  localStorage.removeItem(CACHE_KEY);
}

/* --------------------------------- auth -------------------------------- */

const toUser = (user) => (user ? { uid: user.uid, email: user.email } : null);

export async function login(email, password) {
  const { mod, auth: a } = await auth();
  return toUser((await mod.signInWithEmailAndPassword(a, email, password)).user);
}
export async function register(email, password) {
  const { mod, auth: a } = await auth();
  return toUser((await mod.createUserWithEmailAndPassword(a, email, password)).user);
}
export async function loginGoogle() {
  const { mod, auth: a } = await auth();
  return toUser((await mod.signInWithPopup(a, new mod.GoogleAuthProvider())).user);
}
export async function resetPassword(email) {
  const { mod, auth: a } = await auth();
  await mod.sendPasswordResetEmail(a, email);
}
export async function logout() {
  const { mod, auth: a } = await auth();
  return mod.signOut(a);
}
export async function onAuth(callback) {
  const { mod, auth: a } = await auth();
  return mod.onAuthStateChanged(a, (user) => callback(toUser(user)));
}

/* ------------------------ visitor data (needs login) ------------------------ */

/** { watchlist, watched, favs, reviews } or null when this user has no document yet. */
export async function loadUserData(uid) {
  const snap = await getDoc(doc(db(), "users", uid));
  return snap.exists() ? snap.data() : null;
}

/** Lists only; merge:true keeps the user's `reviews` untouched. */
export async function saveUserLists(uid, lists) {
  await setDoc(doc(db(), "users", uid), { ...lists, updatedAt: serverTimestamp() }, { merge: true });
}

/** Community aggregate { sum, count } for a movie, or null. */
export async function loadRating(movieId) {
  const snap = await getDoc(doc(db(), "ratings", movieId));
  return snap.exists() ? snap.data() : null;
}

/**
 * Save (or, with rating 0, remove) one user's rating + note AND update the community aggregate in ONE transaction.
 * firestore.rules re-checks that the aggregate changed by exactly this user's delta.
 */
export async function saveRating(uid, movieId, rating, review) {
  const database = db();
  const userRef = doc(database, "users", uid);
  const aggregateRef = doc(database, "ratings", movieId);
  await runTransaction(database, async (tx) => {
    const userSnap = await tx.get(userRef); // all reads first
    const aggSnap = await tx.get(aggregateRef);
    const data = userSnap.exists() ? userSnap.data() : {};
    const reviews = { ...(data.reviews || {}) };
    const before = reviews[movieId]?.rating || 0;
    if (rating > 0) reviews[movieId] = { rating, review: review || "" };
    else delete reviews[movieId];

    if (userSnap.exists()) tx.update(userRef, { reviews, updatedAt: serverTimestamp() });
    else tx.set(userRef, { watchlist: [], watched: [], favs: [], reviews, updatedAt: serverTimestamp() });

    const current = aggSnap.exists() ? aggSnap.data() : null;
    const next = ratingDelta(current, before, rating);
    if (next.sum !== (current?.sum || 0) || next.count !== (current?.count || 0)) tx.set(aggregateRef, next);
  });
}
