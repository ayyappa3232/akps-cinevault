import { useDispatch, useSelector } from "react-redux";
import { showToast } from "../store/uiSlice";
import { toggleList } from "../store/userSlice";

/**
 * Add/remove a movie in watchlist | watched | favs | reminders.
 * Works without an account (saved on this device). The first time per browser session a signed-out visitor gets a
 * one-line reminder that signing in syncs it across devices. Reminders get their own confirmation text.
 */
export function useListToggle() {
  const dispatch = useDispatch();
  const signedIn = useSelector((s) => !!s.auth.user);
  const user = useSelector((s) => s.user);
  return (list, id) => {
    const wasOn = user[list].includes(id);
    dispatch(toggleList({ list, id }));
    if (list === "reminders") {
      dispatch(showToast(wasOn ? "Reminder removed" : "Reminder set. You will see it on the Home page when the release is near."));
      return;
    }
    if (!signedIn && !sessionStorage.getItem("cv_local_hint")) {
      sessionStorage.setItem("cv_local_hint", "1");
      dispatch(showToast("Saved on this device only. Sign in to sync across your devices."));
    }
  };
}
