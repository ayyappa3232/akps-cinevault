import { useDispatch, useSelector } from "react-redux";
import { showToast } from "../store/uiSlice";
import { toggleList } from "../store/userSlice";

/**
 * Add/remove a movie in watchlist | watched | favs. Works without an account (saved on this device); the first time
 * per browser session a signed-out visitor gets a one-line reminder that signing in syncs it across devices.
 */
export function useListToggle() {
  const dispatch = useDispatch();
  const signedIn = useSelector((s) => !!s.auth.user);
  return (list, id) => {
    dispatch(toggleList({ list, id }));
    if (!signedIn && !sessionStorage.getItem("cv_local_hint")) {
      sessionStorage.setItem("cv_local_hint", "1");
      dispatch(showToast("Saved on this device only. Sign in to sync across your devices."));
    }
  };
}
