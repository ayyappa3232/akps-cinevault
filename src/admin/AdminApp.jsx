import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { env, missingEnv } from "../config/env";
import { service } from "../services";
import { setUser } from "../store/authSlice";
import AdminLayout from "./AdminLayout";
import Dashboard from "./Dashboard";
import ImportExport from "./ImportExport";
import LoginPage from "./LoginPage";
import MovieForm from "./MovieForm";
import MoviesAdmin from "./MoviesAdmin";

/**
 * Admin entry. The ONLY public admin URL is the login page (/<VITE_ADMIN_PATH>); every other admin route
 * redirects there until you are signed in as the admin UID.
 *
 * IMPORTANT: this client-side check is for convenience. The real protection is Firestore security rules
 * (firestore.rules): even if someone bypassed this code, the database refuses their writes.
 */
export default function AdminApp() {
  const dispatch = useDispatch();
  const { user, ready } = useSelector((s) => s.auth);
  const missing = missingEnv({ admin: true });
  const base = `/${env.adminPath}`;

  useEffect(() => {
    if (missing.length) return undefined;
    let unsubscribe;
    service.onAuth((u) => dispatch(setUser(u))).then((off) => (unsubscribe = off));
    return () => unsubscribe && unsubscribe();
  }, [dispatch, missing.length]);

  // Keep the admin pages out of search engines.
  useEffect(() => {
    const meta = Object.assign(document.createElement("meta"), { name: "robots", content: "noindex,nofollow" });
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  if (missing.length) {
    return (
      <div className="admin-wrap"><div className="panel">
        <h2>Setup needed</h2><p>Fill these in <code>.env</code> and restart:</p>
        <ul>{missing.map((m) => <li key={m}><code>{m}</code></li>)}</ul>
      </div></div>
    );
  }
  if (!ready) return <div className="empty">Loading…</div>;

  const isAdmin = !!user && user.uid === env.adminUid;
  return (
    <Routes>
      <Route index element={isAdmin ? <Navigate to={`${base}/dashboard`} replace /> : <LoginPage user={user} />} />
      <Route element={isAdmin ? <AdminLayout /> : <Navigate to={base} replace />}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="movies" element={<MoviesAdmin />} />
        <Route path="movies/new" element={<MovieForm />} />
        <Route path="movies/:id" element={<MovieForm />} />
        <Route path="import" element={<ImportExport />} />
      </Route>
      <Route path="*" element={<Navigate to={base} replace />} />
    </Routes>
  );
}
