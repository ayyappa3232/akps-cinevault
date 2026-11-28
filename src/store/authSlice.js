/** Sign-in state for BOTH visitors and the admin (the admin is simply the user whose UID matches VITE_ADMIN_UID). */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { service } from "../services";

const MESSAGES = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-email": "That email address is not valid.",
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/weak-password": "Use a password of at least 6 characters.",
  "auth/missing-password": "Enter your password.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network problem. Check your connection.",
  "auth/popup-closed-by-user": "Sign-in was cancelled.",
  "auth/popup-blocked": "Your browser blocked the sign-in popup. Allow popups and try again.",
  "auth/operation-not-allowed": "This sign-in method is not enabled yet (Firebase console → Authentication).",
};

const attempt = (fn) => async (args, { rejectWithValue }) => {
  try {
    return await fn(args);
  } catch (error) {
    return rejectWithValue(MESSAGES[error.code] || "Something went wrong. Please try again.");
  }
};

export const login = createAsyncThunk("auth/login", attempt(({ email, password }) => service.login(email, password)));
export const register = createAsyncThunk("auth/register", attempt(({ email, password }) => service.register(email, password)));
export const loginGoogle = createAsyncThunk("auth/google", attempt(() => service.loginGoogle()));
export const resetPassword = createAsyncThunk("auth/reset", attempt(({ email }) => service.resetPassword(email)));
export const resendVerification = createAsyncThunk("auth/resendVerification", attempt(() => service.resendVerification()));
/** Call after the visitor clicked the email link: picks up the new "verified" state. */
export const refreshUser = createAsyncThunk("auth/refreshUser", attempt(() => service.refreshUser()));
export const logout = createAsyncThunk("auth/logout", async () => {
  // Let pending list changes reach the account before this device forgets them (see store/sync.js).
  const promises = [];
  window.dispatchEvent(new CustomEvent("cv:flush", { detail: { promises } }));
  await Promise.allSettled(promises);
  return service.logout();
});

const slice = createSlice({
  name: "auth",
  initialState: { user: null, ready: false, busy: false, error: null },
  reducers: {
    setUser(state, action) { state.user = action.payload; state.ready = true; },
    clearError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    for (const thunk of [login, register, loginGoogle, resetPassword, resendVerification, refreshUser]) {
      builder
        .addCase(thunk.pending, (s) => { s.busy = true; s.error = null; })
        .addCase(thunk.fulfilled, (s, a) => { s.busy = false; if (![resetPassword, resendVerification].includes(thunk) && a.payload) s.user = a.payload; })
        .addCase(thunk.rejected, (s, a) => { s.busy = false; s.error = a.payload || "Something went wrong."; });
    }
    builder.addCase(logout.fulfilled, (s) => { s.user = null; });
  },
});
export const { setUser, clearError } = slice.actions;
export default slice.reducer;
