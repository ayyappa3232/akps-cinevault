/** Small UI state: All Movies filters, compare list (max 4) and the toast message. */
import { createSlice } from "@reduxjs/toolkit";
import { DEFAULT_FILTERS } from "../lib/filters";

const slice = createSlice({
  name: "ui",
  initialState: { filters: { ...DEFAULT_FILTERS }, compare: [], toast: null },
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
  },
});
export const { setFilter, resetFilters, toggleCompare, clearCompare, showToast, hideToast } = slice.actions;
export default slice.reducer;
