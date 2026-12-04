import { useCallback, useEffect, useState } from "react";
import type { BrowserAdapter } from "../types/browser";
import { samePixels, type Pixels } from "./siteIcon";

// A reserved TLD: the browser has never stored a favicon for this page.
const PROBE_URL = "https://favicon-probe.pinora.invalid/";

type Verdict = "real" | "missing";
type Read = Pixels | "unreadable" | "failed";

const settled = new Map<string, Verdict>();
const checks = new Map<string, Promise<Verdict>>();
const references = new Map<string, Promise<Read>>();

function read(src: string): Promise<Read> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context || !canvas.width || !canvas.height) {
          resolve("unreadable");
          return;
        }
        context.drawImage(image, 0, 0);
        resolve(context.getImageData(0, 0, canvas.width, canvas.height));
      } catch {
        resolve("unreadable");
      }
    };
    image.onerror = () => resolve("failed");
    image.src = src;
  });
}

function check(src: string, reference: string | undefined): Promise<Verdict> {
  let pending = checks.get(src);
  if (!pending) {
    let probe: Promise<Read> = Promise.resolve("unreadable");
    if (reference) {
      probe = references.get(reference) ?? read(reference);
      references.set(reference, probe);
    }
    pending = Promise.all([read(src), probe]).then(([image, generic]) => {
      const verdict: Verdict =
        image === "failed"
          ? "missing"
          : typeof image === "string" || typeof generic === "string"
            ? "real"
            : samePixels(image, generic)
              ? "missing"
              : "real";
      settled.set(src, verdict);
      return verdict;
    });
    checks.set(src, pending);
  }
  return pending;
}

export type FaviconState =
  | { status: "ready"; src: string }
  | { status: "pending" }
  | { status: "missing" };

// Shows a favicon only once it is known to be the site's own image.
export function useFavicon(
  adapter: BrowserAdapter,
  url: string | undefined,
  size: number,
): FaviconState & { fail: () => void } {
  const src = url ? adapter.favicon(url, size) : undefined;
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!src || settled.has(src)) return;
    let alive = true;
    void check(src, adapter.favicon(PROBE_URL, size)).then(() => {
      if (alive) rerender((count) => count + 1);
    });
    return () => {
      alive = false;
    };
  }, [adapter, src, size]);
  const fail = useCallback(() => {
    if (!src) return;
    settled.set(src, "missing");
    rerender((count) => count + 1);
  }, [src]);
  const verdict = src ? settled.get(src) : "missing";
  return verdict === "real"
    ? { status: "ready", src: src!, fail }
    : verdict === "missing"
      ? { status: "missing", fail }
      : { status: "pending", fail };
}
