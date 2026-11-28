/**
 * Reads the VITE_* variables from .env. Remember: Vite copies these into the public bundle.
 * Only public values belong here (see .env.example).
 */
const e = import.meta.env;
const demo = e.VITE_DEMO === "true";

export const env = {
  demo,
  adminPath: (e.VITE_ADMIN_PATH || "admin").replace(/[^a-zA-Z0-9_-]/g, "") || "admin",
  adminUid: demo ? "demo-admin" : e.VITE_ADMIN_UID || "",
  firebase: {
    apiKey: e.VITE_FIREBASE_API_KEY,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: e.VITE_FIREBASE_PROJECT_ID,
    storageBucket: e.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: e.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: e.VITE_FIREBASE_APP_ID,
  },
  /** Optional reCAPTCHA v3 site key for Firebase App Check (see README). Empty = App Check off. */
  appCheckSiteKey: e.VITE_APPCHECK_SITE_KEY || "",
  cloudinary: { cloudName: e.VITE_CLOUDINARY_CLOUD_NAME, uploadPreset: e.VITE_CLOUDINARY_UPLOAD_PRESET },
};

/** Names of required variables that are empty. `admin: true` also requires the admin UID. */
export function missingEnv({ admin = false } = {}) {
  if (env.demo) return [];
  const need = {
    VITE_FIREBASE_API_KEY: env.firebase.apiKey,
    VITE_FIREBASE_AUTH_DOMAIN: env.firebase.authDomain,
    VITE_FIREBASE_PROJECT_ID: env.firebase.projectId,
    VITE_FIREBASE_APP_ID: env.firebase.appId,
  };
  if (admin) need.VITE_ADMIN_UID = env.adminUid;
  return Object.keys(need).filter((key) => !need[key]);
}
