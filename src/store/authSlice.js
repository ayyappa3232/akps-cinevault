/** Admin sign-in state. Only used on the admin routes. */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { service } from "../services";

const MESSAGES = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/invalid-email": "That email address is not valid.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network problem. Check your connection.",
};

export const login = createAsyncThunk("auth/login", async ({ email, password }, { rejectWithValue }) => {
  try {
    return await service.login(email, password);
  } catch (error) {
    return rejectWithValue(MESSAGES[error.code] || "Could not sign in.");
  }
});
export const logout = createAsyncThunk("auth/logout", () => service.logout());

const slice = createSlice({
  name: "auth",
  initialState: { user: null, ready: false, busy: false, error: null },
  reducers: {
    setUser(state, action) { state.user = action.payload; state.ready = true; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (s) => { s.busy = true; s.error = null; })
      .addCase(login.fulfilled, (s, a) => { s.busy = false; s.user = a.payload; })
      .addCase(login.rejected, (s, a) => { s.busy = false; s.error = a.payload || "Could not sign in."; })
      .addCase(logout.fulfilled, (s) => { s.user = null; });
  },
});
export const { setUser } = slice.actions;
export default slice.reducer;
