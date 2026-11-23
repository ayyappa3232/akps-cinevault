import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Styled dropdown that replaces the native <select> (the browser's own list cannot be styled).
 * Props: value, onChange(value), options [{ value, label }], label (accessible name).
 * Keyboard: Enter/Space/Arrow opens · arrows/Home/End move · type to jump · Enter selects · Esc/Tab closes.
 */
export default function Select({ value, onChange, options, label }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({});
  const trigger = useRef(null);
  const panel = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const selected = options.findIndex((o) => String(o.value) === String(value));

  function show() {
    const box = trigger.current.getBoundingClientRect();
    const below = window.innerHeight - box.bottom - 12;
    const above = box.top - 12;
    const up = below < 200 && above > below;
    setPosition({
      left: Math.max(8, Math.min(box.left, window.innerWidth - Math.max(box.width, 180) - 8)),
      minWidth: box.width,
      maxHeight: Math.min(320, up ? above : below),
      ...(up ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }),
    });
    setActive(Math.max(selected, 0));
    setOpen(true);
  }

  function choose(index) {
    setOpen(false);
    trigger.current?.focus();
    if (index !== selected) onChange(options[index].value);
  }

  // Close on outside click, scroll or resize.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!panel.current?.contains(e.target) && !trigger.current?.contains(e.target)) setOpen(false);
    };
    const scroll = (e) => {
      if (!panel.current?.contains(e.target)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("mousedown", outside);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (open) panel.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(e) {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        show();
      }
      return;
    }
    const last = options.length - 1;
    const keys = {
      ArrowDown: () => setActive((a) => (a >= last ? 0 : a + 1)),
      ArrowUp: () => setActive((a) => (a <= 0 ? last : a - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      " ": () => choose(active),
      Escape: () => setOpen(false),
      Tab: () => setOpen(false),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    } else if (e.key.length === 1) {
      const now = Date.now();
      typed.current.text = now - typed.current.at > 700 ? e.key : typed.current.text + e.key;
      typed.current.at = now;
      const hit = options.findIndex((o) => String(o.label).toLowerCase().startsWith(typed.current.text.toLowerCase()));
      if (hit >= 0) setActive(hit);
    }
  }

  // Inside a <dialog> the list must be rendered in that dialog, or the dialog's top layer would cover it.
  const host = open ? trigger.current?.closest("dialog") || document.body : null;

  return (
    <div className={`cs ${value === "" ? "is-empty" : ""}`}>
      <button
        type="button"
        ref={trigger}
        className="cs-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        {options[selected]?.label ?? ""}
      </button>
      {open &&
        createPortal(
          <div className="cs-panel" role="listbox" ref={panel} style={position}>
            {options.map((o, i) => (
              <div
                key={String(o.value)}
                role="option"
                aria-selected={i === selected}
                className={`cs-opt ${i === active ? "is-active" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <span>{o.label}</span>
                <i aria-hidden="true">✓</i>
              </div>
            ))}
          </div>,
          host,
        )}
    </div>
  );
}

/** Convenience: build options from plain strings, with an "All" first entry. */
export const withAll = (values, allLabel = "All") => [
  { value: "", label: allLabel },
  ...values.map((v) => (typeof v === "object" ? v : { value: v, label: String(v) })),
];
