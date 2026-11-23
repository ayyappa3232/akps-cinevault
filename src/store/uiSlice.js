/** Small UI state: All Movies filters, compare list (max 4), the toast, and the sign-in dialog. */
import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_FILTERS } from "../lib/filters";

const slice = createSlice({
  name: "ui",
  initialState: { filters: { ...DEFAULT_FILTERS }, compare: [], toast: null, authModal: { open: false, reason: "" } },
  reducers: {
    setFilter(state, { payload }) { Object.assign(state.filters, payload); },
    resetFilters(state) { state.filters = { ...DEFAULT_FILTERS }; },
    toggleCompare(state, { payload: id }) {
      const i = state.compare.indexOf(id);
      if (i >= 0) state.compare.splice(i, 1);
      else if (state.compare.length < 4) state.compare.push(id);
    },
    clearCompare(state) { state.compare = []; },
    showToast(state, { payload }) { state.toast = { id: Date.now(), message: payload }; },
    hideToast(state) { state.toast = null; },
    /** Open the sign-in dialog; `reason` explains why ("Sign in to rate movies."). */
    openAuth(state, { payload }) { state.authModal = { open: true, reason: payload || "" }; },
    closeAuth(state) { state.authModal = { open: false, reason: "" }; },
  },
});
export const { setFilter, resetFilters, toggleCompare, clearCompare, showToast, hideToast, openAuth, closeAuth } = slice.actions;
export default slice.reducer;
