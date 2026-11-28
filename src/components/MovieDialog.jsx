import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { CHILD_LEVEL_INFO, ERA_LABELS, NAME_MAX, NAME_MIN, PLATFORMS, REVIEW_MAX_CHARS, STATUS_LABELS } from "../config/constants";
import { env } from "../config/env";
import { buildIcs } from "../lib/calendar";
import { ottFreshness } from "../lib/ott";
import { similarTo } from "../lib/reco";
import { useCommunityRating } from "../hooks/useCommunityRating";
import { useListToggle } from "../hooks/useListToggle";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { selectMovies } from "../store/selectors";
import { refreshUser, resendVerification } from "../store/authSlice";
import { openAuth, showToast, toggleCompare } from "../store/uiSlice";
import { pushHistory, saveReview } from "../store/userSlice";
import Poster from "./Poster";
import Rail from "./Rail";
import ReviewsSection from "./ReviewsSection";
import Select from "./Select";

/** Accepts a bare 11-character id or any YouTube URL; returns the id (or ""). */
export function youtubeId(input) {
  const fromUrl = String(input || "").match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
  if (fromUrl) return fromUrl[1];
  return /^[\w-]{11}$/.test(input || "") ? input : "";
}

/** Try the OTT app first (deep link), then fall back to the website if the page is still visible. */
function openOtt(appUrl, webUrl) {
  if (!appUrl) return window.open(webUrl, "_blank", "noopener");
  let left = false;
  document.addEventListener("visibilitychange", () => (left = document.hidden), { once: true });
  window.location.href = appUrl;
  setTimeout(() => !left && window.open(webUrl, "_blank", "noopener"), 1200);
}

function OttButton({ movie, option }) {
  const platform = PLATFORMS[option.p] || {};
  const q = encodeURIComponent(`${movie.title} ${movie.year}`);
  const web = option.web || (platform.web || "").replace("{q}", q);
  const app = option.app || (platform.app || "").replace("{q}", q);
  const status = option.s || "unverified";
  const tone = status === "verified" ? "ok" : status === "unavailable" ? "no" : "warn";
  const { state } = ottFreshness(option);
  const date = option.checked ? new Date(option.checked + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
  return (
    <span className="ottb">
      <button className="btn" disabled={status === "unavailable" || !web} onClick={() => openOtt(app, web)}>{option.p} ↗</button>
      <span className="ottmeta">
        <span className={`badge ${tone}`}>{status}</span>
        {date && <small className={state === "stale" ? "err" : "mut"}>checked {date}{state === "stale" ? " · may be out of date" : ""}</small>}
      </span>
    </span>
  );
}

/** "ayyappa.p@gmail.com" -> "Ayyappa P" (a starting point; the visitor can edit it). Never the full email. */
const suggestName = (email) =>
  String(email || "").split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, NAME_MAX);

const Chips = ({ items }) => <ul className="chiplist">{items.map((i) => <li key={i}>{i}</li>)}</ul>;

/**
 * WHAT NEEDS AN ACCOUNT?
 *   No account : browse, compare, share, trailers, watchlist / watched / favourites (saved on THIS device)
 *   Account    : the same lists synced across devices, plus rating and reviewing
 */
export default function MovieDialog({ id }) {
  const ref = useRef(null);
  const dispatch = useDispatch();
  const toggle = useListToggle();
  const { close } = useMovieDialog();
  const movies = useSelector(selectMovies);
  const user = useSelector((s) => s.user);
  const account = useSelector((s) => s.auth.user);
  const compare = useSelector((s) => s.ui.compare);
  const movie = movies.find((m) => m.id === id);
  const community = useCommunityRating(id);
  const [playing, setPlaying] = useState(false);
  const [rating, setRating] = useState("");
  const [notes, setNotes] = useState("");
  const [publish, setPublish] = useState(true);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [reviewsTick, setReviewsTick] = useState(0);
  const isAdmin = !!account && !!env.adminUid && account.uid === env.adminUid;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal(); // removing the element on unmount also leaves the top layer
  }, []);
  useEffect(() => {
    setPlaying(false);
    setRating(String(user.reviews[id]?.rating || ""));
    setNotes(user.reviews[id]?.review || "");
    setPublish(user.reviews[id] ? !!user.reviews[id].public : true);
    setName(user.displayName || suggestName(account?.email));
    if (movie) dispatch(pushHistory(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, !!movie]);

  const yt = movie ? youtubeId(movie.trailer) : "";
  const guide = movie?.parentGuide;
  const level = guide && (CHILD_LEVEL_INFO[guide.children] || { label: guide.children, tone: "warn" });
  const listButton = (list, label) => (
    <button className={`btn ${user[list].includes(id) ? "on" : ""}`} onClick={() => toggle(list, id)}>{label}</button>
  );
  const askToSignIn = (reason) => dispatch(openAuth(reason));

  async function share() {
    const url = `${location.origin}/?movie=${id}`;
    try {
      if (navigator.share) await navigator.share({ title: movie.title, url });
      else {
        await navigator.clipboard.writeText(url);
        dispatch(showToast("Link copied"));
      }
    } catch {
      /* share cancelled */
    }
  }

  function addToCalendar() {
    const ics = buildIcs(movie);
    if (!ics) return;
    const link = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })),
      download: `${movie.id}-release.ics`,
    });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    dispatch(showToast("Calendar file downloaded. Open it to add the release date (with a reminder the day before)."));
  }

  async function saveMyReview() {
    const text = notes.trim();
    const willPublish = publish && text.length > 0 && Number(rating) > 0;
    if (willPublish && (name.trim().length < NAME_MIN || name.trim().length > NAME_MAX)) {
      return dispatch(showToast(`Display name must be ${NAME_MIN}-${NAME_MAX} characters.`));
    }
    setSaving(true);
    try {
      await dispatch(saveReview({ id, rating: Number(rating) || 0, review: notes, publish: willPublish, name: name.trim() })).unwrap();
      community.refresh();
      setReviewsTick((t) => t + 1);
      dispatch(showToast(!rating ? "Your rating was removed" : willPublish ? "Saved and published" : "Saved to your account"));
    } catch (error) {
      dispatch(showToast(/permission/i.test(error.message || "") ? "Not allowed. Is your email verified?" : "Could not save. Check your connection and try again."));
    } finally {
      setSaving(false);
    }
  }

  async function checkVerified() {
    const result = await dispatch(refreshUser());
    dispatch(showToast(refreshUser.fulfilled.match(result) && result.payload?.emailVerified ? "Email verified. You can rate now." : "Not verified yet. Open the link in the email first."));
  }
  async function resend() {
    const result = await dispatch(resendVerification());
    dispatch(showToast(resendVerification.fulfilled.match(result) ? "Verification email sent. Check your inbox and spam." : "Could not send the email. Try again shortly."));
  }

  return (
    <dialog ref={ref} onClose={close} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <button className="x" onClick={() => ref.current.close()} aria-label="Close">✕</button>
      <div className="sc">
        {!movie ? (
          <div className="dl"><div className="empty">This movie is not in the catalogue.</div></div>
        ) : (
          <div className="dl">
            <aside>
              <Poster movie={movie} />
              <div className="acts">
                {listButton("watchlist", "＋ Watchlist")}
                {listButton("watched", "✓ Watched")}
                {listButton("favs", "♥ Favourite")}
                {movie.section === "upcoming" && listButton("reminders", user.reminders.includes(id) ? "🔔 Reminder on" : "🔔 Remind me")}
                {movie.section === "upcoming" && /^\d{4}-\d{2}-\d{2}$/.test(movie.releaseDate) && <button className="btn" onClick={addToCalendar}>📅 Add to calendar</button>}
                <button className={`btn ${compare.includes(id) ? "on" : ""}`} onClick={() => dispatch(toggleCompare(id))}>⇄ Compare</button>
                <button className="btn" onClick={share}>↗ Share</button>
              </div>
              <p className="acct-note">
                {account ? (
                  <>✓ Lists sync to your account.</>
                ) : (
                  <>Lists are saved on this device. <button className="link" onClick={() => askToSignIn("Sign in to sync your lists across devices.")}>Sign in to sync</button></>
                )}
              </p>
            </aside>
            <div className="body">
              <h1>{movie.title}</h1>
              {movie.original && <p className="orig">{movie.original}</p>}
              <div className="meta">
                <span className="badge gold">{movie.year}</span>
                <span className="badge">{movie.category}</span>
                <span className="badge">{movie.lang}</span>
                {movie.imdb && <span className="badge gold">IMDb {movie.imdb}</span>}
                {community.average !== null && (
                  <span className="badge gold" title={`${community.count} viewer rating${community.count === 1 ? "" : "s"}`}>
                    Viewers ★ {community.average.toFixed(1)} · {community.count}
                  </span>
                )}
                {movie.duration && <span className="badge">{movie.duration} min</span>}
                {movie.era && <span className="badge">{ERA_LABELS[movie.era]}</span>}
                {movie.section === "streaming" && <span className="badge ok">Streaming now</span>}
                {movie.section === "upcoming" && <span className="badge warn">{STATUS_LABELS[movie.status]}</span>}
                {/^\d{4}-\d{2}-\d{2}$/.test(movie.releaseDate) && (
                  <span className="badge gold">
                    {new Date(movie.releaseDate + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                  </span>
                )}
                {movie.genres.map((g) => <span className="badge" key={g}>{g}</span>)}
              </div>
              <p className="syn">{movie.synopsis}</p>
              {movie.why && <p className="why"><b>Why watch</b>{movie.why}</p>}
              {(movie.director || movie.cast.length > 0) && (
                <dl className="cr">
                  {movie.director && <><dt>Director</dt><dd>{movie.director}</dd></>}
                  {movie.cast.length > 0 && <><dt>Cast</dt><dd>{movie.cast.join(", ")}</dd></>}
                </dl>
              )}

              {guide && (
                <section>
                  <h3>Parent guide</h3>
                  <div className="pg">
                    <span className={`badge ${level.tone}`}>{level.label}{guide.age ? ` · ${guide.age}` : ""}</span>
                    <div>{guide.reason && <p>{guide.reason}</p>}{guide.concerns?.length > 0 && <Chips items={guide.concerns} />}</div>
                  </div>
                </section>
              )}
              {movie.learning.length > 0 && (
                <section><h3>What you’ll take away</h3><ul className="points">{movie.learning.map((l) => <li key={l}>{l}</li>)}</ul></section>
              )}
              {movie.watchFor.length > 0 && <section><h3>Watch for</h3><Chips items={movie.watchFor} /></section>}
              {movie.historicalImportance && <section><h3>Why it matters</h3><p className="syn">{movie.historicalImportance}</p></section>}

              <section>
                <h3>Where to watch in India</h3>
                <div className="ottl">
                  {movie.ott.length ? movie.ott.map((o) => <OttButton key={o.p} movie={movie} option={o} />) : <span className="mut">No listing yet.</span>}
                </div>
              </section>

              <section>
                <h3>Trailer</h3>
                {yt && playing ? (
                  <iframe className="vid" title="Trailer" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" allow="autoplay;encrypted-media;fullscreen;picture-in-picture"
                    src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1`} />
                ) : yt ? (
                  <button className="thumb" aria-label="Play trailer" style={{ backgroundImage: `url(https://i.ytimg.com/vi/${yt}/hqdefault.jpg)` }} onClick={() => setPlaying(true)}><span>▶</span></button>
                ) : null}
                <a className="btn" target="_blank" rel="noopener noreferrer"
                  href={yt ? `https://www.youtube.com/watch?v=${yt}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${movie.title} ${movie.year} official trailer`)}`}>
                  {yt ? "Open on YouTube" : "Find trailer on YouTube"}
                </a>
              </section>

              <section>
                <h3>Ratings &amp; reviews</h3>
                <p className="community">
                  {community.loading ? "Loading viewer ratings…" : community.average !== null
                    ? <><b>★ {community.average.toFixed(1)}</b> / 5 from {community.count} viewer{community.count === 1 ? "" : "s"}</>
                    : "No viewer ratings yet. Be the first."}
                </p>
                {!account ? (
                  <div className="lockbox">
                    <b>Sign in to rate this movie</b>
                    <p>Ratings and reviews are saved to your account (not this device), and everyone’s ratings are averaged above.</p>
                    <button className="btn pri" onClick={() => askToSignIn("Sign in to rate and review movies.")}>Sign in or create an account</button>
                  </div>
                ) : !account.emailVerified ? (
                  <div className="lockbox">
                    <b>Verify your email to rate and review</b>
                    <p>We sent a link to <b>{account.email}</b>. Open it, then tap the button. (This keeps fake accounts from skewing ratings.)</p>
                    <div className="row">
                      <button className="btn pri" onClick={checkVerified}>I’ve verified my email</button>
                      <button className="btn" onClick={resend}>Resend email</button>
                    </div>
                  </div>
                ) : (
                  <div className="f">
                    <label>Your rating
                      <Select label="Your rating" value={rating} onChange={setRating}
                        options={[{ value: "", label: "No rating" }, ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${"★".repeat(n)}  ${n} / 5` }))]} />
                    </label>
                    <label>Your review (optional)
                      <textarea rows={3} maxLength={REVIEW_MAX_CHARS} value={notes} placeholder="What stayed with you? Keep it spoiler-free." onChange={(e) => setNotes(e.target.value)} />
                      <small className="mut">{notes.length}/{REVIEW_MAX_CHARS}</small>
                    </label>
                    {notes.trim() && Number(rating) > 0 && (
                      <>
                        <label className="check"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish my review publicly with my display name</label>
                        {publish && <label>Display name shown with your review<input value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} /></label>}
                        {!publish && <small className="mut">Not published: only you can see this note.</small>}
                      </>
                    )}
                    <button className="btn pri" disabled={saving} onClick={saveMyReview}>{saving ? "Saving…" : user.reviews[id] ? "Update my rating" : "Save my rating"}</button>
                  </div>
                )}
                <ReviewsSection movieId={id} isAdmin={isAdmin} refreshKey={reviewsTick} />
              </section>
              <Rail title="Similar movies" movies={similarTo(movie, movies)} />
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
