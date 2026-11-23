import { useEffect, useState } from "react";
import { hueOf } from "../lib/catalogue";
import { cld, POSTER_TX } from "../lib/cloudinary";

/** Generated cover underneath, real image on top (removed if it fails to load or no poster is set). */
export default function Poster({ movie }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [movie.poster]);
  return (
    <div className="ph">
      <div className="art" style={{ "--h": hueOf(movie.id) }}>
        <b>{movie.title}</b>
        <i>{movie.year || ""}</i>
      </div>
      {movie.poster && !failed && (
        <img loading="lazy" src={cld(movie.poster, POSTER_TX)} alt={`${movie.title} poster`} onError={() => setFailed(true)} />
      )}
    </div>
  );
}
