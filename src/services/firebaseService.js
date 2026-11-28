/**
 * Firebase implementation of the data service (Auth + Firestore). Loaded lazily, see services/index.js.
 *
 * FIRESTORE LAYOUT
 *   meta/catalogue                  { version, updatedAt }                          bumped on every admin write
 *   catalogue/<shardId>             { section, lang, count, movies[], updatedAt }   public read, admin write
 *   users/<uid>                     { watchlist, watched, favs, reminders, reviews{}, displayName, updatedAt }   that user only
 *   ratings/<movieId>               { sum, count }                                  community average (public read)
 *   ratings/<movieId>/reviews/<uid> { name, rating, text, at }                      PUBLIC review (public read, owner write)
 *
 * READ COST (Spark = 50,000 reads/day): catalogue 1 read when the browser cache is current; signed-in visitor +1 per
 * session; opening a movie +1 (rating); "Read viewer reviews" +1 per review shown (10 at a time, only when clicked).
 */
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import {
  collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, startAfter, writeBatch,
} from "firebase/firestore";
import { env } from "../config/env";
import { ratingDelta } from "../lib/userSync";

const CACHE_KEY = "cv_catalogue_cache";
let app;

/** Initialise Firebase once. When a site key is configured, App Check proves requests come from this site. */
const getApp = () => {
  if (!app) {
    app = initializeApp(env.firebase);
    if (env.appCheckSiteKey) {
      if (import.meta.env.DEV) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true; // local dev: prints a token to register in the console
      initializeAppCheck(app, { provider: new ReCaptchaV3Provider(env.appCheckSiteKey), isTokenAutoRefreshEnabled: true });
    }
  }
  return app;
};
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
      batch.set(ref, { section: shard.section, lang: shard.lang, count: shard.movies.length, movies: shard.movies, updatedAt: serverTimestamp() });
    } else batch.delete(ref);
  }
  batch.set(doc(db(), "meta", "catalogue"), { version: increment(1), updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
  localStorage.removeItem(CACHE_KEY);
}

/* --------------------------------- auth -------------------------------- */

const toUser = (user) => (user ? { uid: user.uid, email: user.email, emailVerified: !!user.emailVerified } : null);

export async function login(email, password) {
  const { mod, auth: a } = await auth();
  return toUser((await mod.signInWithEmailAndPassword(a, email, password)).user);
}
/** Creates the account and sends the verification email (rating and reviewing need a verified email). */
export async function register(email, password) {
  const { mod, auth: a } = await auth();
  const { user } = await mod.createUserWithEmailAndPassword(a, email, password);
  try {
    await mod.sendEmailVerification(user);
  } catch {
    /* the visitor can use "Resend" */
  }
  return toUser(user);
}
export async function loginGoogle() {
  const { mod, auth: a } = await auth();
  return toUser((await mod.signInWithPopup(a, new mod.GoogleAuthProvider())).user); // Google accounts are already verified
}
export async function resetPassword(email) {
  const { mod, auth: a } = await auth();
  await mod.sendPasswordResetEmail(a, email);
}
export async function resendVerification() {
  const { mod, auth: a } = await auth();
  if (a.currentUser) await mod.sendEmailVerification(a.currentUser);
}
/** After the visitor clicked the link in the email: reload the user AND refresh the token (the rules read email_verified from it). */
export async function refreshUser() {
  const { auth: a } = await auth();
  if (!a.currentUser) return null;
  await a.currentUser.reload();
  await a.currentUser.getIdToken(true);
  return toUser(a.currentUser);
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

export async function loadUserData(uid) {
  const snap = await getDoc(doc(db(), "users", uid));
  return snap.exists() ? snap.data() : null;
}

/** Lists only; merge:true keeps the user's `reviews` and `displayName` untouched. */
export async function saveUserLists(uid, lists) {
  await setDoc(doc(db(), "users", uid), { ...lists, updatedAt: serverTimestamp() }, { merge: true });
}

export async function loadRating(movieId) {
  const snap = await getDoc(doc(db(), "ratings", movieId));
  return snap.exists() ? snap.data() : null;
}

/**
 * Save (or, with rating 0, remove) one user's rating + note, update the community average, and publish or unpublish the
 * public review, all in ONE transaction. firestore.rules re-check the average's arithmetic, that the public review's
 * rating matches, and that the email is verified.
 * options: { publish: boolean, name: string }  (name = display name shown on a public review)
 */
export async function saveRating(uid, movieId, rating, review, options = {}) {
  const database = db();
  const userRef = doc(database, "users", uid);
  const aggregateRef = doc(database, "ratings", movieId);
  const reviewRef = doc(database, "ratings", movieId, "reviews", uid);
  await runTransaction(database, async (tx) => {
    const userSnap = await tx.get(userRef); // all reads first
    const aggSnap = await tx.get(aggregateRef);
    const data = userSnap.exists() ? userSnap.data() : {};
    const reviews = { ...(data.reviews || {}) };
    const before = reviews[movieId]?.rating || 0;
    const wasPublic = !!reviews[movieId]?.public;
    const text = (review || "").trim();
    const publish = rating > 0 && !!options.publish && text.length > 0 && !!options.name;

    if (rating > 0) reviews[movieId] = { rating, review: review || "", public: publish };
    else delete reviews[movieId];

    const profile = { reviews, updatedAt: serverTimestamp(), ...(options.name ? { displayName: options.name } : {}) };
    if (userSnap.exists()) tx.update(userRef, profile);
    else tx.set(userRef, { watchlist: [], watched: [], favs: [], reminders: [], ...profile });

    const current = aggSnap.exists() ? aggSnap.data() : null;
    const next = ratingDelta(current, before, rating);
    if (next.sum !== (current?.sum || 0) || next.count !== (current?.count || 0)) tx.set(aggregateRef, next);

    if (publish) tx.set(reviewRef, { name: options.name, rating, text, at: serverTimestamp() });
    else if (wasPublic) tx.delete(reviewRef);
  });
}

/** Public reviews, newest first, `pageSize` at a time. Pass the previous `cursor` to get the next page. */
export async function loadReviews(movieId, { after = null, pageSize = 10 } = {}) {
  const col = collection(db(), "ratings", movieId, "reviews");
  const q = after
    ? query(col, orderBy("at", "desc"), startAfter(after), limit(pageSize))
    : query(col, orderBy("at", "desc"), limit(pageSize));
  const snap = await getDocs(q);
  const items = snap.docs.map((d) => {
    const x = d.data();
    return { uid: d.id, name: x.name, rating: x.rating, text: x.text, at: x.at?.toMillis ? x.at.toMillis() : null };
  });
  return { items, cursor: snap.docs[snap.docs.length - 1] || null, done: snap.docs.length < pageSize };
}

/** Moderation (admin only by rules; the owner can also delete their own). The rating itself still counts. */
export async function deleteReview(movieId, uid) {
  await deleteDoc(doc(db(), "ratings", movieId, "reviews", uid));
}
