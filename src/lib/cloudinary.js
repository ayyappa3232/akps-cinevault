/**
 * Cloudinary image helpers. Firebase Storage needs a paid plan for new projects, so images live on
 * Cloudinary's free plan. Uploads use an UNSIGNED preset (no secret in the browser). Protect the preset in the
 * Cloudinary console: allowed formats jpg/png/webp, a fixed folder, and an incoming size limit.
 */
import { env } from "../config/env";

export const cloudinaryReady = () => !!(env.cloudinary.cloudName && env.cloudinary.uploadPreset);
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const POSTER_TX = "f_auto,q_auto,w_400";
export const BACKDROP_TX = "f_auto,q_auto,w_1280";

/** Upload one image file, or copy an https image URL (Cloudinary fetches it); resolves to the new https URL. */
export async function uploadImage(file) {
  if (!cloudinaryReady()) throw new Error("Cloudinary is not configured (see .env.example).");
  if (typeof file !== "string") {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPG, PNG or WebP image.");
    if (file.size > MAX_UPLOAD_BYTES) throw new Error("Image is larger than 5 MB.");
  } else if (!/^https:\/\//.test(file)) throw new Error("Only https image URLs can be copied.");
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", env.cloudinary.uploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || `Upload failed (${response.status})`);
  return data.secure_url;
}

/** Ask Cloudinary for a resized, auto-format version, e.g. cld(url, POSTER_TX). Other hosts pass through. */
export function cld(url, transform) {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  return url.replace("/upload/", `/upload/${transform}/`);
}
