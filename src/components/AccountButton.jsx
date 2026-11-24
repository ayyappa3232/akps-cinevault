import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { env } from "../config/env";
import { logout } from "../store/authSlice";
import { openAuth, showToast } from "../store/uiSlice";

const PersonIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></svg>
);

/** Top-bar account control: "Sign in" when signed out, an avatar with a small menu when signed in. */
export default function AccountButton() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);

  const isAdmin = !!user && !!env.adminUid && user.uid === env.adminUid; // only the admin ever sees the admin link

  if (!user) {
    return (
      <button className="btn acct" onClick={() => dispatch(openAuth("Sign in to sync your lists and rate movies."))} aria-label="Sign in">
        <PersonIcon /><span className="lbl">Sign in</span>
      </button>
    );
  }
  return (
    <div className="acct-wrap" ref={box}>
      <button className="avatar" onClick={() => setOpen(!open)} aria-label="Account menu" aria-expanded={open}>
        {(user.email || "?")[0].toUpperCase()}
      </button>
      {open && (
        <div className="acct-menu" role="menu">
          <p className="acct-email">{user.email}</p>
          <p className="mut">Your lists and ratings sync across devices.</p>
          {isAdmin && <Link className="btn pri" to={`/${env.adminPath}`} onClick={() => setOpen(false)}>Admin panel →</Link>}
          <button className="btn" onClick={() => { setOpen(false); dispatch(logout()).then(() => dispatch(showToast("Signed out"))); }}>Sign out</button>
        </div>
      )}
    </div>
  );
}
