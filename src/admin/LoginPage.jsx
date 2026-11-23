import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { env } from "../config/env";
import { login, logout } from "../store/authSlice";

export default function LoginPage({ user }) {
  const dispatch = useDispatch();
  const { busy, error } = useSelector((s) => s.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const notAdmin = !!user && user.uid !== env.adminUid;

  // A signed-in account that is not the admin is signed straight back out.
  useEffect(() => { if (notAdmin) dispatch(logout()); }, [notAdmin, dispatch]);

  return (
    <div className="admin-wrap">
      <form className="panel login" onSubmit={(e) => { e.preventDefault(); dispatch(login({ email: email.trim(), password })); }}>
        <h1>CINE<b>VAULT</b></h1>
        <p className="mut">Admin sign in</p>
        {env.demo && <div className="note">Demo mode: any email and a password of 6+ characters works. Data stays in this browser.</div>}
        <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {notAdmin && <div className="note warn">That account is not authorised.</div>}
        {error && <div className="note warn" role="alert">{error}</div>}
        <button className="btn pri" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
