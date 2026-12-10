import { csrfFetch } from "./csrf-fetch";
import { maxMediaBytes, mediaTypes, type MediaPurpose } from "./media-upload";

export async function uploadToCloudinary(file: File, purpose: MediaPurpose) {
  if (!file.size || file.size > maxMediaBytes || !mediaTypes.some(type => type === file.type)) {
    throw new Error("Choose a JPEG, PNG or WebP image up to 4 MiB.");
  }
  const form = new FormData();
  form.set("file", file);
  form.set("purpose", purpose);
  const response = await csrfFetch("/api/admin/media", { method: "POST", body: form });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Upload failed.");
  return result as { public_id: string; secure_url: string };
}

export function getResponsiveImageUrls(url: string) {
  const transformed = (width: number) => url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/)/,
    `$1f_auto,q_auto,c_limit,w_${width}/`,
  );
  return {
    thumbnail: transformed(150),
    small: transformed(400),
    medium: transformed(800),
    large: transformed(1200),
    original: url,
  };
}
