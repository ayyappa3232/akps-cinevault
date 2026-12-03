/**
 * The ONE place the UI talks to a backend. Each function loads the right implementation on first use,
 * so Firebase code is only downloaded when needed and demo mode never touches Firebase.
 *
 *   catalogue : loadCatalogue({force}) · writeShards(changes)                 (writes: admin only, by rules)
 *   auth      : login · register · loginGoogle · resetPassword · resendVerification · refreshUser · logout · onAuth
 *   visitor   : loadUserData(uid) · saveUserLists(uid, lists) · loadRating(movieId) · saveRating(uid, movieId, rating, review, {publish, name})
 *   reviews   : loadReviews(movieId, {after, pageSize}) · deleteReview(movieId, uid)
 */
import { env } from "../config/env";

const impl = () => (env.demo ? import("./demoService") : import("./firebaseService"));
const call = (name) => async (...args) => (await impl())[name](...args);

export const service = {
  /** Start downloading the backend code early (in parallel with the first render). */
  warm: () => { impl(); },
  loadCatalogue: call("loadCatalogue"),
  writeShards: call("writeShards"),
  login: call("login"),
  register: call("register"),
  loginGoogle: call("loginGoogle"),
  resetPassword: call("resetPassword"),
  resendVerification: call("resendVerification"),
  refreshUser: call("refreshUser"),
  logout: call("logout"),
  /** Resolves to an unsubscribe function. */
  onAuth: call("onAuth"),
  loadUserData: call("loadUserData"),
  saveUserLists: call("saveUserLists"),
  loadRating: call("loadRating"),
  saveRating: call("saveRating"),
  loadReviews: call("loadReviews"),
  deleteReview: call("deleteReview"),
};
