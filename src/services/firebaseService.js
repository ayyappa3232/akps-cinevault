/**
 * Firebase implementation of the data service (Auth + Firestore). Loaded lazily, see services/index.js.
 *
 * FIRESTORE LAYOUT
 *   meta/catalogue            { version: number, updatedAt }          bumped on EVERY admin write
 *   catalogue/<shardId>       { section, lang, count, movies: [...], updatedAt }   e.g. past__telugu
 *
 * READ COST (Spark = 50,000 reads/day): a visitor reads meta/catalogue (1 read). If the version matches the copy
 * saved in their browser, that is all. Otherwise they read every shard once (about 10-20 reads) and cache it.
 */
import { initializeApp } from "firebase/app";
import {
  collection, doc, getDoc, getDocs, getFirestore, increment, serverTimestamp, writeBatch,
} from "firebase/firestore";
import { env } from "../config/env";

const CACHE_KEY = "cv_catalogue_cache";
let app;
const getApp = () => (app ??= initializeApp(env.firebase));
const db = () => getFirestore(getApp());

/** Auth code is only downloaded when the admin page needs it (the public site never loads it). */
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
    /* storage full or blocked: the site still works, just without the cache */
  }
};

const flatten = (shards) =>
  Object.values(shards).flatMap((shard) => (shard.movies || []).map((movie) => ({ ...movie, section: shard.section })));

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

/**
 * Write the changed shards in ONE atomic batch and bump the version.
 * `changes` is { shardId: {section, lang, movies} | null } (null = delete that shard).
 * Firestore rules only allow this for the admin UID.
 */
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
  localStorage.removeItem(CACHE_KEY); // the admin's own cache is now stale
}

const toUser = (user) => (user ? { uid: user.uid, email: user.email } : null);

export async function login(email, password) {
  const { mod, auth: a } = await auth();
  return toUser((await mod.signInWithEmailAndPassword(a, email, password)).user);
}
export async function logout() {
  const { mod, auth: a } = await auth();
  return mod.signOut(a);
}
export async function onAuth(callback) {
  const { mod, auth: a } = await auth();
  return mod.onAuthStateChanged(a, (user) => callback(toUser(user)));
}
