import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { hideToast } from "../store/uiSlice";

export default function Toast() {
  const toast = useSelector((s) => s.ui.toast);
  const dispatch = useDispatch();
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => dispatch(hideToast()), 3600);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);
  return (
    <div id="toast" role="status" className={toast ? "show" : ""}>
      {toast?.message}
    </div>
  );
}
