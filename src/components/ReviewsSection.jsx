import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { service } from "../services";
import { showToast } from "../store/uiSlice";

const when = (ms) => (ms ? new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
const FRESH = { open: false, items: [], cursor: null, done: false, loading: false, error: "" };

/**
 * Public viewer reviews. Loaded only when the visitor asks (each review is one Firestore read), 10 at a time.
 * The admin sees a Remove button on each review (moderation); the rating itself still counts in the average.
 */
export default function ReviewsSection({ movieId, isAdmin, refreshKey }) {
  const dispatch = useDispatch();
  const [state, setState] = useState(FRESH);
  const current = useRef(movieId);

  useEffect(() => { current.current = movieId; setState(FRESH); }, [movieId]);

  async function load(more) {
    setState((s) => ({ ...s, open: true, loading: true, error: "" }));
    try {
      const page = await service.loadReviews(movieId, { after: more ? state.cursor : null });
      if (current.current !== movieId) return;
      setState((s) => ({ ...s, open: true, loading: false, items: more ? [...s.items, ...page.items] : page.items, cursor: page.cursor, done: page.done }));
    } catch {
      setState((s) => ({ ...s, loading: false, error: "Could not load reviews right now." }));
    }
  }

  // After the visitor saves their own review, refresh the list if it is open.
  useEffect(() => { if (state.open && refreshKey) load(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [refreshKey]);

  async function remove(item) {
    if (!confirm(`Remove ${item.name}'s review? The rating still counts.`)) return;
    try {
      await service.deleteReview(movieId, item.uid);
      setState((s) => ({ ...s, items: s.items.filter((x) => x.uid !== item.uid) }));
      dispatch(showToast("Review removed"));
    } catch {
      dispatch(showToast("Could not remove the review"));
    }
  }

  if (!state.open) {
    return <button className="btn" onClick={() => load(false)}>Read viewer reviews</button>;
  }
  return (
    <div className="reviews" aria-live="polite">
      {state.items.map((r) => (
        <article className="review" key={r.uid}>
          <header>
            <b>{r.name}</b>
            <span className="stars" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="dim">{"★".repeat(5 - r.rating)}</span></span>
            <small className="mut">{when(r.at)}</small>
            {isAdmin && <button className="link" onClick={() => remove(r)}>Remove</button>}
          </header>
          <p>{r.text}</p>
        </article>
      ))}
      {!state.loading && !state.items.length && !state.error && <p className="mut">No public reviews yet.</p>}
      {state.error && <p className="err">{state.error}</p>}
      {state.loading && <p className="mut">Loading…</p>}
      {!state.loading && !state.done && state.items.length > 0 && <button className="btn" onClick={() => load(true)}>Load more</button>}
    </div>
  );
}
