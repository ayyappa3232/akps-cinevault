/**
 * Keeps a signed-in visitor's lists in step with Firestore (users/<uid>).
 *
 *  - On sign-in (hydrate): chooseLists() decides between this device and the account (see lib/userSync.js).
 *    Local-only ratings from before accounts existed are uploaded once.
 *  - While signed in: every change to the lists is pushed 1.5 s after the last change (fewer writes on Spark).
 *    A "dirty" marker in localStorage records changes that have not reached the account yet, so closing the tab or
 *    reloading before the push never loses them. The push is also flushed when the tab is hidden and before sign-out.
 *  - Signed out: nothing is sent anywhere.
 */
import { service } from "../services";
import { chooseLists, listsKey, pickLists, syncErrorMessage } from "../lib/userSync";
import { showToast } from "./uiSlice";
import { replaceLists, replaceReviews, setDisplayName, setReviewLocal } from "./userSlice";

const LINK_KEY = "cv_linked_uid"; // which account this device's lists belong to
const DIRTY_KEY = "cv_lists_dirty"; // uid whose local list changes have not reached the account yet
const PUSH_DELAY_MS = 1500;

/** Tell the visitor once per browser session (not on every page load); tell the developer in the console. */
function reportSyncProblem(store, error) {
  console.warn(
    `[CineVault] Account sync failed (${error?.code || error?.message}).` +
      (error?.code === "permission-denied" ? " Deploy the latest rules: firebase deploy --only firestore:rules" : ""),
  );
  if (sessionStorage.getItem("cv_sync_warned")) return;
  sessionStorage.setItem("cv_sync_warned", "1");
  store.dispatch(showToast(syncErrorMessage(error)));
}

export function startSync(store) {
  let uid = null;
  let lastKey = listsKey(store.getState().user);
  let timer = null;
  let hydrating = false;

  /** Push the current lists now. Resolves either way; clears the dirty marker only if nothing changed meanwhile. */
  async function flush() {
    clearTimeout(timer);
    timer = null;
    const target = uid;
    if (!target) return;
    const sent = pickLists(store.getState().user);
    try {
      await service.saveUserLists(target, sent);
      if (listsKey(pickLists(store.getState().user)) === listsKey(sent)) localStorage.removeItem(DIRTY_KEY);
    } catch (error) {
      reportSyncProblem(store, error);
    }
  }

  async function hydrate(nextUid) {
    hydrating = true;
    try {
      const before = store.getState().user;
      const cloud = await service.loadUserData(nextUid);
      const linked = localStorage.getItem(LINK_KEY) === nextUid;
      const dirty = localStorage.getItem(DIRTY_KEY) === nextUid;
      const lists = chooseLists({ local: before, cloud, linked, dirty });

      store.dispatch(replaceLists(lists));
      store.dispatch(replaceReviews(cloud?.reviews || {}));
      store.dispatch(setDisplayName(cloud?.displayName || before.displayName || ""));

      if (!linked) {
        // One-time upload of ratings that were saved locally before accounts existed.
        for (const [id, r] of Object.entries(before.reviews || {})) {
          if (cloud?.reviews?.[id] || !(r.rating > 0)) continue;
          try {
            await service.saveRating(nextUid, id, r.rating, r.review);
            store.dispatch(setReviewLocal({ id, ...r }));
          } catch {
            /* skip this one; the user can re-rate */
          }
        }
      }
      localStorage.setItem(LINK_KEY, nextUid);
      lastKey = listsKey(store.getState().user);
      if (!cloud || listsKey(lists) !== listsKey(pickLists(cloud))) await service.saveUserLists(nextUid, lists);
      localStorage.removeItem(DIRTY_KEY);
    } catch (error) {
      reportSyncProblem(store, error); // dirty marker (if any) stays, so the next load retries
    } finally {
      hydrating = false;
    }
  }

  store.subscribe(() => {
    const state = store.getState();
    const nextUid = state.auth.user?.uid || null;

    if (nextUid !== uid) {
      const previous = uid;
      uid = nextUid;
      clearTimeout(timer);
      timer = null;
      if (uid) hydrate(uid);
      else if (previous) {
        localStorage.removeItem(LINK_KEY);
        localStorage.removeItem(DIRTY_KEY);
      }
      return;
    }
    if (!uid || hydrating) return;

    const key = listsKey(state.user);
    if (key === lastKey) return;
    lastKey = key;
    localStorage.setItem(DIRTY_KEY, uid);
    clearTimeout(timer);
    timer = setTimeout(flush, PUSH_DELAY_MS);
  });

  // Leaving the tab (or switching apps on a phone): send pending changes right away.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && timer) flush();
  });
  // Sign-out asks everyone with pending changes to finish first (the thunk waits for these promises).
  window.addEventListener("cv:flush", (event) => {
    if (timer) event.detail.promises.push(flush());
  });
}
