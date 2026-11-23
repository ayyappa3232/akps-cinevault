import { createSelector } from "@reduxjs/toolkit";

export const selectMovies = (s) => s.catalogue.movies;
export const selectMovieById = (id) => (s) => s.catalogue.movies.find((m) => m.id === id);
export const selectUser = (s) => s.user;

/** Movies for one of the visitor's lists, in the order they were added. */
export const selectListMovies = (list) =>
  createSelector([selectMovies, (s) => s.user[list]], (movies, ids) =>
    ids.map((id) => movies.find((m) => m.id === id)).filter(Boolean),
  );
