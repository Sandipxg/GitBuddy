import { useState, useEffect } from "react";

/**
 * Loads the avatar via fetch → data URL so the bitmap is fully same-origin for
 * html2canvas / html-to-image (blob: URLs and cross-origin <img> often omit or
 * taint the capture).
 *
 * `exportReady` is false until we have a data URL or give up on fetch (HTTPS fallback).
 */
export function useExportableAvatarSrc(avatarUrl: string) {
  // The finished load, tagged with the URL it belongs to. src and exportReady are derived from it
  // during render, so the effect only sets state from async callbacks (no synchronous resets).
  const [loaded, setLoaded] = useState<{ url: string; src: string } | null>(null);

  useEffect(() => {
    if (!avatarUrl) return;

    let cancelled = false;
    const finish = (src: string) => {
      if (!cancelled) setLoaded({ url: avatarUrl, src });
    };

    (async () => {
      try {
        const res = await fetch(avatarUrl, { mode: "cors" });
        if (!res.ok) throw new Error("avatar fetch failed");
        const blob = await res.blob();
        if (cancelled) return;

        const reader = new FileReader();
        reader.onloadend = () => finish(typeof reader.result === "string" ? reader.result : avatarUrl);
        reader.onerror = () => finish(avatarUrl);
        reader.readAsDataURL(blob);
      } catch {
        finish(avatarUrl);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [avatarUrl]);

  if (!avatarUrl) return { src: "", exportReady: true };
  if (loaded?.url === avatarUrl) return { src: loaded.src, exportReady: true };
  return { src: avatarUrl, exportReady: false };
}
