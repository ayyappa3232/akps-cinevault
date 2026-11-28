import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { env } from "./config/env";
import Layout from "./components/Layout";
import AllMovies from "./pages/AllMovies";
import Home from "./pages/Home";
import { Favourites, HiddenGems, MustWatch, Recent, Streaming, Trending, Upcoming, Watched, Watchlist } from "./pages/lists";
import { Collections, Compare, NotFound, OttExplorer, Reminders, Settings, Stats } from "./pages/Others";

// The admin panel is a separate chunk: ordinary visitors never download it.
const AdminApp = lazy(() => import("./admin/AdminApp"));

export default function App() {
  return (
    <Routes>
      <Route path={`/${env.adminPath}/*`} element={<Suspense fallback={<div className="empty">Loading…</div>}><AdminApp /></Suspense>} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="all" element={<AllMovies />} />
        <Route path="streaming" element={<Streaming />} />
        <Route path="upcoming" element={<Upcoming />} />
        <Route path="trending" element={<Trending />} />
        <Route path="must-watch" element={<MustWatch />} />
        <Route path="hidden-gems" element={<HiddenGems />} />
        <Route path="ott" element={<OttExplorer />} />
        <Route path="collections" element={<Collections />} />
        <Route path="watchlist" element={<Watchlist />} />
        <Route path="watched" element={<Watched />} />
        <Route path="favourites" element={<Favourites />} />
        <Route path="recent" element={<Recent />} />
        <Route path="reminders" element={<Reminders />} />
        <Route path="stats" element={<Stats />} />
        <Route path="settings" element={<Settings />} />
        <Route path="compare" element={<Compare />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
