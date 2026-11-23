/**
 * The visitor's own data (watchlist, watched, favourites, reviews, history). It lives only in their browser
 * (localStorage), never in Firestore, so it costs nothing and needs no account.
 */
import { createSlice } from "@reduxjs/toolkit";

export const USER_KEY = "cv_user";
const empty = () => ({ watchlist: [], watched: [], favs: [], reviews: {}, history: [] });

function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(USER_KEY)) };
  } catch {
    return empty();
  }
}

const ids = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");

const slice = createSlice({
  name: "user",
  initialState: load,
  reducers: {
    /** payload: { list: "watchlist" | "watched" | "favs", id } */
    toggleList(state, { payload: { list, id } }) {
      const i = state[list].indexOf(id);
      if (i < 0) state[list].unshift(id);
      else state[list].splice(i, 1);
    },
    setReview(state, { payload: { id, rating, review } }) {
      state.reviews[id] = { rating: Math.min(5, Math.max(0, +rating || 0)), review: String(review || "").slice(0, 1000) };
    },
    pushHistory(state, { payload: id }) {
      state.history = [id, ...state.history.filter((x) => x !== id)].slice(0, 30);
    },
    clearHistory(state) { state.history = []; },
    wipe: empty,
    /** Safe restore from a backup file: anything malformed is rejected. Returns via `restored` flag in the thunk. */
    restore(state, { payload: d }) {
      if (![d.watchlist, d.watched, d.favs, d.history].every(ids)) return;
      state.watchlist = d.watchlist; state.watched = d.watched; state.favs = d.favs; state.history = d.history;
      state.reviews = {};
      Object.entries(d.reviews || {}).forEach(([k, v]) => {
        if (v && typeof v === "object") state.reviews[k] = { rating: Math.min(5, Math.max(0, +v.rating || 0)), review: String(v.review || "").slice(0, 1000) };
      });
    },
  },
});
export const { toggleList, setReview, pushHistory, clearHistory, wipe, restore } = slice.actions;
export const isValidBackup = (d) => !!d && typeof d === "object" && [d.watchlist, d.watched, d.favs, d.history].every(ids);
export default slice.reducer;
