/**
 * The visitor's own data: watchlist, watched, favourites, ratings/reviews, history.
 *
 *  - Signed OUT: lists are kept in this browser (localStorage). Ratings need an account.
 *  - Signed IN : lists and ratings are mirrored to Firestore by store/sync.js, so they follow you across devices.
 *  - History ("recently viewed") always stays on this device.
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { service } from "../services";
import { LIST_KEYS } from "../lib/userSync";
import { logout } from "./authSlice";

export const USER_KEY = "cv_user";
const empty = () => ({ watchlist: [], watched: [], favs: [], reminders: [], reviews: {}, history: [], displayName: "" });

function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(USER_KEY)) };
  } catch {
    return empty();
  }
}

const isIdList = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
const clampReview = (v) => ({ rating: Math.min(5, Math.max(0, +v.rating || 0)), review: String(v.review || "").slice(0, 1000) });

/** Save a rating to the account (transaction + community average). Rejects when signed out. */
/** payload: { id, rating (0 removes), review, publish (show the review publicly), name (display name for a public review) } */
export const saveReview = createAsyncThunk("user/saveReview", async ({ id, rating, review, publish, name }, { getState }) => {
  const uid = getState().auth.user?.uid;
  if (!uid) throw new Error("Sign in to rate movies.");
  await service.saveRating(uid, id, rating, review, { publish, name });
  return { id, rating, review, publish: !!publish && rating > 0 && !!(review || "").trim(), name };
});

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
    pushHistory(state, { payload: id }) { state.history = [id, ...state.history.filter((x) => x !== id)].slice(0, 30); },
    clearHistory(state) { state.history = []; },
    /** Used by sync after sign-in: replace the three lists / the ratings with the merged result. */
    replaceLists(state, { payload }) { LIST_KEYS.forEach((k) => (state[k] = payload[k] || [])); },
    replaceReviews(state, { payload }) { state.reviews = payload || {}; },
    setDisplayName(state, { payload }) { state.displayName = String(payload || "").slice(0, 24); },
    setReviewLocal(state, { payload: { id, rating, review } }) {
      if (rating > 0) state.reviews[id] = clampReview({ rating, review });
      else delete state.reviews[id];
    },
    /** "Erase my personal data": lists + history (signed-in lists are cleared in the account too, via sync). */
    wipeLists(state) { LIST_KEYS.forEach((k) => (state[k] = [])); state.history = []; },
    /** Restore from a backup file; anything malformed is rejected. */
    restore(state, { payload: d }) {
      if (![d.watchlist, d.watched, d.favs, d.history].every(isIdList)) return;
      LIST_KEYS.forEach((k) => (state[k] = isIdList(d[k]) ? d[k] : [])); // older backups have no "reminders"
      state.history = d.history;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(saveReview.fulfilled, (state, { payload: { id, rating, review, publish, name } }) => {
        if (rating > 0) state.reviews[id] = { ...clampReview({ rating, review }), public: !!publish };
        else delete state.reviews[id];
        if (publish && name) state.displayName = name.slice(0, 24);
      })
      // Signing out clears this device so the next person does not see your lists.
      .addCase(logout.fulfilled, () => empty());
  },
});
export const { toggleList, pushHistory, clearHistory, replaceLists, replaceReviews, setDisplayName, setReviewLocal, wipeLists, restore } = slice.actions;
export const isValidBackup = (d) => !!d && typeof d === "object" && [d.watchlist, d.watched, d.favs, d.history].every(isIdList);
export default slice.reducer;
