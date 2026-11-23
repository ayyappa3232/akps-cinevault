import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { hueOf } from "../lib/catalogue";
import { cld, BACKDROP_TX } from "../lib/cloudinary";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { toggleList } from "../store/userSlice";
import Poster from "./Poster";

/** Home hero: scroll-snap slides, dots, arrows, auto-advance every 6.5 s (paused on hover or hidden tab). */
export default function Carousel({ movies, todayId }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const [hover, setHover] = useState(false);
  const { open } = useMovieDialog();
  const dispatch = useDispatch();
  const watchlist = useSelector((s) => s.user.watchlist);

  const go = (i) => track.current?.scrollTo({ left: ((i + movies.length) % movies.length) * track.current.clientWidth, behavior: "smooth" });
  useEffect(() => {
    if (movies.length < 2 || hover || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden && !document.querySelector("dialog[open]")) go(index + 1);
    }, 6500);
    return () => clearInterval(timer);
  });

  return (
    <section className="car" aria-roledescription="carousel" aria-label="Featured movies" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="track" ref={track} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}>
        {movies.map((m) => (
          <div className="slide" key={m.id} style={{ "--h": hueOf(m.id) }}>
            {m.backdrop && (
              <>
                <img className="bd" src={cld(m.backdrop, BACKDROP_TX)} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />
                <div className="shade" />
              </>
            )}
            <div className="hin">
              <span className="badge gold">{m.id === todayId ? "Movie of the day" : m.featured ? "Featured" : "Top pick"}</span>
              <h1>{m.title}</h1>
              <p className="meta">{[m.year, m.lang, m.genres.join(", ")].filter(Boolean).join(" · ")}{m.imdb ? ` · ★ ${m.imdb}` : ""}</p>
              <p className="lead">{m.why || m.synopsis}</p>
              <div className="row">
                <button className="btn pri" onClick={() => open(m.id)}>View details</button>
                <button className="btn" onClick={() => dispatch(toggleList({ list: "watchlist", id: m.id }))}>
                  {watchlist.includes(m.id) ? "✓ In watchlist" : "＋ Watchlist"}
                </button>
              </div>
            </div>
            <div className="hpost"><Poster movie={m} /></div>
          </div>
        ))}
      </div>
      {movies.length > 1 && (
        <>
          <button className="cb l" onClick={() => go(index - 1)} aria-label="Previous slide">‹</button>
          <button className="cb r" onClick={() => go(index + 1)} aria-label="Next slide">›</button>
          <div className="dots">
            {movies.map((m, i) => (
              <button key={m.id} className={i === index ? "on" : ""} onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
