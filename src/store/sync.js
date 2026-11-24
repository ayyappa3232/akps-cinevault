/**
 * Keeps a signed-in visitor's lists in step with Firestore (users/<uid>).
 *
 *  • On sign-in (hydrate):
 *      first time on this device  -> MERGE: everything in the account + everything saved on this device
 *      returning to this device   -> the ACCOUNT wins (so removals made on another device stick)
 *      Local-only ratings from before accounts existed are uploaded once.
 *  • While signed in: every change to the three lists is pushed after a 1.5 s pause (fewer writes on Spark).
 *  • Signed out: nothing is sent anywhere.
 */
import { service } from "../services";
import { listsKey, mergeLists, pickLists, syncErrorMessage } from "../lib/userSync";
import { showToast } from "./uiSlice";
import { replaceLists, replaceReviews, setReviewLocal } from "./userSlice";

const LINK_KEY = "cv_linked_uid"; // which account this device's lists belong to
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

  async function hydrate(nextUid) {
    hydrating = true;
    try {
      const before = store.getState().user;
      const cloud = await service.loadUserData(nextUid);
      const linked = localStorage.getItem(LINK_KEY) === nextUid;
      const local = pickLists(before);
      const lists = !cloud ? local : linked ? pickLists(cloud) : mergeLists(local, cloud);

      store.dispatch(replaceLists(lists));
      store.dispatch(replaceReviews(cloud?.reviews || {}));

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
    } catch (error) {
      reportSyncProblem(store, error);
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
      if (uid) hydrate(uid);
      else if (previous) localStorage.removeItem(LINK_KEY);
      return;
    }
    if (!uid || hydrating) return;

    const key = listsKey(state.user);
    if (key === lastKey) return;
    lastKey = key;
    clearTimeout(timer);
    timer = setTimeout(() => {
      service
        .saveUserLists(uid, pickLists(store.getState().user))
        .catch((error) => reportSyncProblem(store, error));
    }, PUSH_DELAY_MS);
  });
}
