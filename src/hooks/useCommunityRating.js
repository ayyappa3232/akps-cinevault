import { useEffect, useState } from "react";
import { service } from "../services";
import { averageRating } from "../lib/userSync";

const cache = new Map(); // movieId -> aggregate, so reopening a movie costs no extra Firestore read

/** Everyone's average rating for a movie: { average, count, loading, refresh }. */
export function useCommunityRating(movieId) {
  const [aggregate, setAggregate] = useState(cache.get(movieId) || null);
  const [loading, setLoading] = useState(!cache.has(movieId));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    if (cache.has(movieId) && tick === 0) {
      setAggregate(cache.get(movieId));
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    service
      .loadRating(movieId)
      .then((a) => { cache.set(movieId, a); if (alive) setAggregate(a); })
      .catch(() => { if (alive) setAggregate(null); })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [movieId, tick]);

  return { average: averageRating(aggregate), count: aggregate?.count || 0, loading, refresh: () => setTick((t) => t + 1) };
}
