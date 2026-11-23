import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { env } from "../config/env";
import { clearError, login, loginGoogle, register, resetPassword } from "../store/authSlice";
import { closeAuth, showToast } from "../store/uiSlice";

/** Sign in / create account dialog for visitors. Opened from anywhere with dispatch(openAuth("reason")). */
export default function AuthModal() {
  const dispatch = useDispatch();
  const ref = useRef(null);
  const { open, reason } = useSelector((s) => s.ui.authModal);
  const { busy, error, user } = useSelector((s) => s.auth);
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) {
      dispatch(clearError());
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, dispatch]);

  // Close and confirm once sign-in has worked.
  useEffect(() => {
    if (user && open) {
      dispatch(closeAuth());
      dispatch(showToast(`Signed in as ${user.email}`));
      setPassword("");
    }
  }, [user, open, dispatch]);

  const submit = (e) => {
    e.preventDefault();
    dispatch((mode === "signin" ? login : register)({ email: email.trim(), password }));
  };
  async function forgot() {
    if (!email.trim()) return dispatch(showToast("Enter your email first, then tap “Forgot password?”."));
    const result = await dispatch(resetPassword({ email: email.trim() }));
    if (resetPassword.fulfilled.match(result)) dispatch(showToast("If that account exists, a reset email is on its way."));
  }

  return (
    <dialog ref={ref} className="sheet authdlg" onClose={() => dispatch(closeAuth())} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <button className="x" onClick={() => ref.current.close()} aria-label="Close">✕</button>
      <div className="sc">
        <form className="auth-body" onSubmit={submit}>
          <h2>{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
          {reason && <p className="auth-reason">{reason}</p>}
          <ul className="auth-perks">
            <li>Sync your watchlist, watched list and favourites on every device</li>
            <li>Rate and review movies; see what everyone thinks</li>
          </ul>
          {env.demo && <div className="note">Demo mode: any email and a 6+ character password works.</div>}

          {!env.demo && (
            <>
              <button type="button" className="btn google" disabled={busy} onClick={() => dispatch(loginGoogle())}>
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
                Continue with Google
              </button>
              <div className="or"><span>or</span></div>
            </>
          )}

          <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <div className="note warn" role="alert">{error}</div>}
          <button className="btn pri" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
          <div className="auth-links">
            {mode === "signin" ? (
              <>
                <button type="button" className="link" onClick={forgot}>Forgot password?</button>
                <button type="button" className="link" onClick={() => { setMode("signup"); dispatch(clearError()); }}>New here? Create an account</button>
              </>
            ) : (
              <button type="button" className="link" onClick={() => { setMode("signin"); dispatch(clearError()); }}>Already have an account? Sign in</button>
            )}
          </div>
        </form>
      </div>
    </dialog>
  );
}
