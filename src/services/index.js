/**
 * The ONE place the UI talks to a backend. Every function loads the right implementation on first use,
 * so Firebase code is only downloaded when needed and demo mode never touches Firebase.
 *
 *   loadCatalogue({force}) -> { version, movies }
 *   writeShards(changes)   -> void          (admin only; enforced by Firestore rules)
 *   login / logout / onAuth
 */
import { env } from "../config/env";

const impl = () => (env.demo ? import("./demoService") : import("./firebaseService"));

export const service = {
  loadCatalogue: async (options) => (await impl()).loadCatalogue(options),
  writeShards: async (changes) => (await impl()).writeShards(changes),
  login: async (email, password) => (await impl()).login(email, password),
  logout: async () => (await impl()).logout(),
  /** Resolves to an unsubscribe function. */
  onAuth: async (callback) => (await impl()).onAuth(callback),
};
