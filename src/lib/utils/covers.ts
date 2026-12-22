import { convertFileSrc, invoke } from "@tauri-apps/api/core";

/**
 * Turn a stored `cover_art` value into something an <img> can load.
 * Covers are stored as local file paths (in the app's covers dir) or remote URLs.
 */
export function coverSrc(cover: string | null | undefined): string | null {
  if (!cover) return null;
  if (/^(https?|data|blob|asset):/i.test(cover)) return cover;
  return convertFileSrc(cover);
}

/** Where online covers come from; the only image hosts the app may download from (see the CSP in tauri.conf.json). */
const COVER_HOSTS = /^https:\/\/(covers\.openlibrary\.org|[\w-]+\.mzstatic\.com)\//i;

/**
 * Save a cover found online into the app's covers folder and return its path, so
 * it's there offline and isn't fetched again every time it's shown. Anything else
 * (or a download that fails) is returned unchanged.
 */
export async function keepCover(cover: string): Promise<string> {
  if (!COVER_HOSTS.test(cover)) return cover;
  try {
    const res = await fetch(cover);
    const blob = await res.blob();
    if (!res.ok || !blob.type.startsWith("image/")) return cover;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return await invoke<string>("save_cover_data_url", { dataUrl });
  } catch {
    return cover;
  }
}
