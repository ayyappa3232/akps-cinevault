import { useSearchParams } from "react-router-dom";

/**
 * The movie details dialog is driven by the URL (?movie=<id>) so it works on any page, the browser Back button
 * closes it, and a shared link opens straight to the movie.
 */
export function useMovieDialog() {
  const [params, setParams] = useSearchParams();
  const update = (change) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      change(next);
      return next;
    });
  return {
    openId: params.get("movie"),
    open: (id) => update((p) => p.set("movie", id)),
    close: () => update((p) => p.delete("movie")),
  };
}
