/**
 * Demo implementation: same API as firebaseService but everything stays in THIS browser (localStorage).
 * Enabled with VITE_DEMO=true. Lets you try the whole app, including the admin panel, without Firebase.
 * Any email + a password of 6+ characters signs in as the demo admin.
 */
const DB_KEY = "cv_demo_db";
const USER_KEY = "cv_demo_user";
const listeners = new Set();

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY)) || { version: 0, shards: {} };
  } catch {
    return { version: 0, shards: {} };
  }
};

export async function loadCatalogue() {
  const db = read();
  const movies = Object.values(db.shards).flatMap((s) => s.movies.map((m) => ({ ...m, section: s.section })));
  return { version: db.version, movies };
}

export async function writeShards(changes) {
  const db = read();
  for (const [id, shard] of Object.entries(changes)) {
    if (shard) db.shards[id] = shard;
    else delete db.shards[id];
  }
  db.version += 1;
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

const currentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};
const notify = () => listeners.forEach((cb) => cb(currentUser()));

export async function login(email, password) {
  if (!email || String(password).length < 6) {
    const error = new Error("demo");
    error.code = "auth/invalid-credential";
    throw error;
  }
  localStorage.setItem(USER_KEY, JSON.stringify({ uid: "demo-admin", email }));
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
