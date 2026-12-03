import { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AdminSkeleton } from "../components/Skeleton";
import Toast from "../components/Toast";
import { env } from "../config/env";
import { logout } from "../store/authSlice";
import { fetchCatalogue } from "../store/catalogueSlice";

const base = `/${env.adminPath}`;

export default function AdminLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const email = useSelector((s) => s.auth.user?.email);
  const { status, error, fresh } = useSelector((s) => s.catalogue);

  // Always start from the server copy so edits never overwrite newer data from another device.
  useEffect(() => { dispatch(fetchCatalogue({ force: true })); }, [dispatch]);

  const link = ({ isActive }) => (isActive ? "on" : "");
  return (
    <div className="admin">
      <header className="admin-top">
        <span className="brand">CINE<b>VAULT</b> <small>admin</small></span>
        <div className="admin-nav" role="navigation" aria-label="Admin">
          <NavLink to={`${base}/dashboard`} className={link}>Dashboard</NavLink>
          <NavLink to={`${base}/movies`} className={link}>Movies</NavLink>
          <NavLink to={`${base}/import`} className={link}>Import / Export</NavLink>
        </div>
        <span className="grow" />
        <a className="btn" href="/" target="_blank" rel="noreferrer">View site ↗</a>
        <button className="btn" onClick={() => dispatch(logout()).then(() => navigate(base))} title={email}>Sign out</button>
      </header>
      <div className="admin-main">
        {status === "error" ? (
          <div className="panel"><h2>Could not load the catalogue</h2><p>{error}</p>
            <button className="btn pri" onClick={() => dispatch(fetchCatalogue({ force: true }))}>Try again</button></div>
        ) : status !== "ready" || !fresh ? <AdminSkeleton /> : <Outlet />} {/* wait for the server copy: never edit a stale cache */}
      </div>
      <Toast />
    </div>
  );
}
