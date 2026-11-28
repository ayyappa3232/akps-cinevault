import { useState } from "react";
import { BACKDROP_TX, POSTER_TX, cld, cloudinaryReady, uploadImage } from "../lib/cloudinary";

/** Upload to Cloudinary (when configured) or paste any https image URL. Shows a preview. */
export default function ImageUpload({ label, value, onChange, kind = "poster" }) {
  const [state, setState] = useState({ busy: false, error: "" });
  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setState({ busy: true, error: "" });
    try {
      onChange(await uploadImage(file));
      setState({ busy: false, error: "" });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }
  async function copyToCloudinary() {
    setState({ busy: true, error: "" });
    try {
      onChange(await uploadImage(value));
      setState({ busy: false, error: "" });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }
  const external = value && !value.includes("res.cloudinary.com");
  return (
    <div className="img-up">
      <span className="lbl">{label}</span>
      <div className={`img-prev ${kind}`}>
        {value ? <img src={cld(value, kind === "poster" ? POSTER_TX : BACKDROP_TX)} alt="" /> : <span className="mut">No image</span>}
      </div>
      <div className="img-ctl">
        <input type="url" placeholder="https://… (or upload)" value={value} onChange={(e) => onChange(e.target.value.trim())} aria-label={`${label} URL`} />
        <label className={`btn ${!cloudinaryReady() || state.busy ? "disabled" : ""}`}>
          {state.busy ? "Uploading…" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={!cloudinaryReady() || state.busy} onChange={pick} />
        </label>
        {external && cloudinaryReady() && <button type="button" className="btn" disabled={state.busy} onClick={copyToCloudinary} title="Store a permanent copy on your Cloudinary account">Copy to Cloudinary</button>}
        {value && <button type="button" className="btn" onClick={() => onChange("")}>Remove</button>}
      </div>
      {!cloudinaryReady() && <small className="mut">Uploads need VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in .env. You can still paste a URL.</small>}
      {state.error && <small className="err" role="alert">{state.error}</small>}
    </div>
  );
}
