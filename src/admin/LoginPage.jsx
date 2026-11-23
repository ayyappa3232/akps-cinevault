import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { env } from "../config/env";
import { login, logout } from "../store/authSlice";

export default function LoginPage({ user }) {
  const dispatch = useDispatch();
  const { busy, error } = useSelector((s) => s.auth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const notAdmin = !!user && user.uid !== env.adminUid; // a normal visitor account

  if (notAdmin) {
    return (
      <div className="admin-wrap">
        <div className="panel login">
          <h1>CINE<b>VAULT</b></h1>
          <div className="note warn">You are signed in as {user.email}, which is not the admin account.</div>
          <button className="btn pri" onClick={() => dispatch(logout())}>Sign out and use the admin account</button>
          <a className="btn" href="/">Back to the site</a>
        </div>
      </div>
    );
  }
  return (
    <div className="admin-wrap">
      <form className="panel login" onSubmit={(e) => { e.preventDefault(); dispatch(login({ email: email.trim(), password })); }}>
        <h1>CINE<b>VAULT</b></h1>
        <p className="mut">Admin sign in</p>
        {env.demo && <div className="note">Demo mode: sign in as <b>admin@demo.local</b> with any 6+ character password.</div>}
        <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <div className="note warn" role="alert">{error}</div>}
        <button className="btn pri" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
