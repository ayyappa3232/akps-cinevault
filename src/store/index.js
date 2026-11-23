import { configureStore } from "@reduxjs/toolkit";
import catalogue from "./catalogueSlice";
import auth from "./authSlice";
import user, { USER_KEY } from "./userSlice";
import ui from "./uiSlice";
import { startSync } from "./sync";

export const store = configureStore({ reducer: { catalogue, auth, user, ui } });

// 1. Keep the visitor's lists on this device (works signed out, and as an offline copy when signed in).
let lastUser = store.getState().user;
store.subscribe(() => {
  const next = store.getState().user;
  if (next === lastUser) return;
  lastUser = next;
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked */
  }
});

// 2. When signed in, mirror lists to the account (see sync.js).
startSync(store);
