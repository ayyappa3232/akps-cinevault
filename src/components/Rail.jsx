import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import MovieCard from "./MovieCard";

/** Horizontal row with Netflix-style arrows on desktop (touch devices just swipe). */
export default function Rail({ title, link, movies }) {
  const row = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: true });

  const update = useCallback(() => {
    const el = row.current;
    if (el) setEdge({ left: el.scrollLeft > 8, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update, movies]);

  if (!movies.length) return null;
  const scroll = (dir) => row.current.scrollBy({ left: dir * row.current.clientWidth * 0.85, behavior: "smooth" });

  return (
    <>
      <div className="sec">
        <h2>{title}</h2>
        {link && <Link to={link}>See all</Link>}
      </div>
      <div className="railw">
        {edge.left && <button className="rb l" onClick={() => scroll(-1)} aria-label="Scroll left">‹</button>}
        <div className="rail" ref={row} onScroll={update}>
          {movies.map((m) => (
            <MovieCard key={m.id} movie={m} />
          ))}
        </div>
        {edge.right && <button className="rb r" onClick={() => scroll(1)} aria-label="Scroll right">›</button>}
      </div>
    </>
  );
}
