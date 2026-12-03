import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchCatalogue, hydrateFromCache } from "../store/catalogueSlice";
import { readCatalogueCache } from "../lib/catalogueCache";
import { PageSkeleton } from "./Skeleton";
import { setUser } from "../store/authSlice";
import { service } from "../services";
import AccountButton from "./AccountButton";
import AuthModal from "./AuthModal";
import { setFilter } from "../store/uiSlice";
import { useMovieDialog } from "../hooks/useMovieDialog";
import { missingEnv } from "../config/env";
import MovieDialog from "./MovieDialog";
import Toast from "./Toast";

/** [path, label, icon]. Add a page: add a <Route> in App.jsx and an entry here. */
const NAV = [
  ["/", "Home", "⌂"], ["/all", "All Movies", "▦"], ["/streaming", "Streaming Now", "◉"], ["/upcoming", "Upcoming", "◐"],
  ["/trending", "Trending", "↗"], ["/must-watch", "Must Watch", "★"], ["/hidden-gems", "Hidden Gems", "◆"],
  ["/ott", "OTT Explorer", "▶"], ["/collections", "Collections", "❏"], ["/watchlist", "Watchlist", "＋"],
  ["/watched", "Watched", "✓"], ["/favourites", "Favourites", "♥"], ["/reminders", "Reminders", "◈"], ["/recent", "Recently Viewed", "◷"],
  ["/stats", "Statistics", "▮"], ["/settings", "Settings", "⚙"],
];
const TABS = [["/", "Home", "⌂"], ["/all", "Movies", "▦"], ["/streaming", "Streaming", "◉"], ["/watchlist", "Watchlist", "＋"]];

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  return online;
}

function SetupNeeded({ missing }) {
  return (
    <main>
      <h1>Setup needed</h1>
      <div className="panel">
        <h2>Add your Firebase settings</h2>
        <p>These variables are empty in your <code>.env</code> file:</p>
        <ul>{missing.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
        <p>Copy <code>.env.example</code> to <code>.env</code>, fill it in, then restart <code>npm run dev</code>. Or set <code>VITE_DEMO=true</code> to try the app without Firebase.</p>
      </div>
    </main>
  );
}

export default function Layout() {
  const missing = missingEnv();
  if (missing.length) return <SetupNeeded missing={missing} />;
  return <Shell />;
}

function Shell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { openId } = useMovieDialog();
  const { status, error, movies } = useSelector((s) => s.catalogue);
  const q = useSelector((s) => s.ui.filters.q);
  const [drawer, setDrawer] = useState(false);
  const search = useRef(null);
  const online = useOnline();

  // Returning visitors see their cached movies instantly; the fetch then checks (in the background) for changes.
  useEffect(() => {
    if (status !== "idle") return;
    const cached = readCatalogueCache();
    if (cached) dispatch(hydrateFromCache(cached));
    dispatch(fetchCatalogue());
  }, [status, dispatch]);
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [pathname]);

  // Follow the sign-in state (visitor or admin). The auth code loads after the first paint.
  useEffect(() => {
    let off;
    service.onAuth((u) => dispatch(setUser(u))).then((unsubscribe) => (off = unsubscribe)).catch(() => {});
    return () => off && off();
  }, [dispatch]);

  // Keyboard shortcuts: "/" focuses search, "r" opens a random movie.
  const { open } = useMovieDialog();
  useEffect(() => {
    const onKey = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return;
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); }
      if (e.key === "r" && movies.length) open(movies[Math.floor(Math.random() * movies.length)].id);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [movies, open]);

  const onSearch = (value) => {
    dispatch(setFilter({ q: value }));
    if (pathname !== "/all") navigate("/all");
  };

  return (
    <>
      {status === "loading" && <div className="loadbar" aria-hidden="true" />}
      <header className="top">
        <button id="menuBtn" aria-label="Menu" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>☰</button>
        <Link to="/" className="brand">CINE<b>VAULT</b></Link>
        <input id="gsearch" ref={search} type="search" placeholder="Search movies  ( / )" aria-label="Search movies" value={q} onChange={(e) => onSearch(e.target.value)} />
        <span className={`net ${online ? "" : "off"}`} role="status">{online ? "Online" : "Offline"}</span>
        <AccountButton />
      </header>
      <nav id="nav" className={drawer ? "open" : ""} aria-label="Main">
        {NAV.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive ? "on" : "")}>
            <i aria-hidden="true">{icon}</i>{label}
          </NavLink>
        ))}
      </nav>
      <div id="scrim" onClick={() => setDrawer(false)} />
      <nav id="tabs" aria-label="Quick">
        {TABS.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => (isActive ? "on" : "")}><i>{icon}</i>{label}</NavLink>
        ))}
        <button onClick={() => setDrawer(!drawer)}><i>☰</i>More</button>
      </nav>
      <main tabIndex={-1}>
        {status === "error" ? (
          <div className="panel">
            <h2>Could not load movies</h2>
            <p>{error}</p>
            <button className="btn pri" onClick={() => dispatch(fetchCatalogue())}>Try again</button>
          </div>
        ) : status === "ready" ? (
          <Outlet />
        ) : (
          <PageSkeleton />
        )}
      </main>
      {openId && status === "ready" && <MovieDialog id={openId} />}
      <CompareBar />
      <AuthModal />
      <Toast />
    </>
  );
}

function CompareBar() {
  const count = useSelector((s) => s.ui.compare.length);
  if (!count) return null;
  return <Link id="cmpBar" to="/compare">Compare ({count})</Link>;
}
