import { useMemo } from "react";
import { useSelector } from "react-redux";
import FilterPanel from "../components/FilterPanel";
import { Grid } from "../components/MovieCard";
import { applyFilters } from "../lib/filters";
import { selectMovies } from "../store/selectors";

export default function AllMovies() {
  const movies = useSelector(selectMovies);
  const filters = useSelector((s) => s.ui.filters);
  const reviews = useSelector((s) => s.user.reviews);
  const results = useMemo(() => applyFilters(movies, filters, reviews), [movies, filters, reviews]);
  return (
    <>
      <h1>All Movies</h1>
      <FilterPanel count={results.length} />
      <p className="mut">{results.length} movie{results.length === 1 ? "" : "s"}</p>
      <Grid movies={results} empty="No movies match. Try clearing the filters." />
    </>
  );
}
