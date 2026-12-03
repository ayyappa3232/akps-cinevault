/**
 * The movie catalogue. Public pages only read it; the admin panel also saves, deletes and imports.
 * Every write goes through persist(): compute the new list, diff it into shards, write only changed shards.
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { service } from "../services";
import { diffShards, normalizeMovie, upsertMovie } from "../lib/catalogue";
import { markChecked } from "../lib/ott";

export const fetchCatalogue = createAsyncThunk("catalogue/fetch", async ({ force = false } = {}) => {
  const { version, movies } = await service.loadCatalogue({ force });
  return { version, movies: movies.map(normalizeMovie) };
});

/** Write the difference between the current and next list, then return the next list. */
async function persist(previous, next) {
  const changes = diffShards(previous, next);
  if (Object.keys(changes).length) await service.writeShards(changes);
  return next;
}

export const saveMovie = createAsyncThunk("catalogue/save", async ({ movie, previousId }, { getState }) => {
  const current = getState().catalogue.movies;
  return persist(current, upsertMovie(current, normalizeMovie(movie), previousId));
});

export const deleteMovie = createAsyncThunk("catalogue/delete", async (id, { getState }) => {
  const current = getState().catalogue.movies;
  return persist(current, current.filter((m) => m.id !== id));
});

/** Admin: record `date` as the last-checked date of the chosen OTT entries ("<movieId>|<platform>" keys). */
export const markOttChecked = createAsyncThunk("catalogue/markChecked", async ({ keys, date }, { getState }) => {
  const current = getState().catalogue.movies;
  return persist(current, markChecked(current, keys, date));
});

/** mode "merge": add new ids and update existing ones. mode "replace": the import becomes the whole catalogue. */
export const importMovies = createAsyncThunk("catalogue/import", async ({ movies, mode }, { getState }) => {
  const current = getState().catalogue.movies;
  const incoming = movies.map(normalizeMovie);
  const next = mode === "replace" ? incoming : incoming.reduce((list, m) => upsertMovie(list, m), current);
  return persist(current, next);
});

const slice = createSlice({
  name: "catalogue",
  // fresh = the movies have been confirmed against the server (false while showing the browser cache)
  initialState: { status: "idle", error: null, version: 0, movies: [], busy: false, fresh: false },
  reducers: {
    /** Show the browser's cached copy immediately; the revalidating fetch follows. */
    hydrateFromCache(state, { payload }) {
      state.status = "ready";
      state.version = payload.version;
      state.movies = payload.movies.map(normalizeMovie);
      state.fresh = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // Revalidating while cached movies are on screen must not flip back to a loading state or an error page.
      .addCase(fetchCatalogue.pending, (s) => { if (s.status !== "ready") s.status = "loading"; s.error = null; })
      .addCase(fetchCatalogue.fulfilled, (s, a) => { s.status = "ready"; s.fresh = true; s.version = a.payload.version; s.movies = a.payload.movies; })
      .addCase(fetchCatalogue.rejected, (s, a) => { s.error = a.error.message; if (s.status !== "ready") s.status = "error"; });
    for (const thunk of [saveMovie, deleteMovie, importMovies, markOttChecked]) {
      builder
        .addCase(thunk.pending, (s) => { s.busy = true; })
        .addCase(thunk.fulfilled, (s, a) => { s.busy = false; s.movies = a.payload; s.version += 1; })
        .addCase(thunk.rejected, (s) => { s.busy = false; });
    }
  },
});
export const { hydrateFromCache } = slice.actions;
export default slice.reducer;
