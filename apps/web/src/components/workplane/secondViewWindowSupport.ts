"use client";

import { useEffect, useState } from "react";
import { readSecondViewPlacement, secondViewSupported, secondViewWindowFeatures } from "@/lib/secondViewPlacement";

/**
 * What the 3D view needs of the second view before its window is shown (Antigravity round 22): opening the window,
 * straight from the click, and whether to offer it at all. The window itself (SecondViewWindow) loads only when it opens.
 */

const WINDOW_NAME = "layerling-second-view";
/** The window's own page (public/view.html), so its address bar names it instead of showing about:blank. */
const VIEW_PAGE = "/view.html";

export function localStorageOrNull() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Opens the window where it was last; called straight from the click, or the browser blocks it as a popup. */
export function openSecondViewWindow(): Window | null {
  // Opened without an address first: a window kept from before (the editor was reloaded) already
  // on its page is taken as it is, where opening the page again would reload it under the view.
  // A new one, still empty, goes to the page.
  let popup: Window | null;
  try {
    popup = window.open("", WINDOW_NAME, secondViewWindowFeatures(readSecondViewPlacement(localStorageOrNull())));
  } catch {
    return null;
  }
  if (!popup || popup.closed) return null;
  try {
    if (popup.location.pathname !== VIEW_PAGE) popup.location.replace(VIEW_PAGE);
  } catch {
    // The window went to another site, whose address cannot be read: send it back by name.
    try {
      const reopened = window.open(VIEW_PAGE, WINDOW_NAME);
      return reopened && !reopened.closed ? reopened : null;
    } catch {
      return null;
    }
  }
  return popup;
}

/** Whether the window shows its own page, loaded far enough to be filled. */
export function viewPageReady(popup: Window) {
  try {
    return !popup.closed && popup.location.pathname === VIEW_PAGE && popup.document.readyState !== "loading";
  } catch {
    return false;
  }
}

/** Whether to offer the second view at all: not on a phone or a tablet. False until mounted, as the served page. */
export function useSecondViewSupported() {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(pointer: coarse)");
    if (!media) return;
    // Chrome and Edge say outright whether they run on a phone or a tablet; the others are judged by their name.
    const userAgentData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
    const apply = () => setSupported(secondViewSupported({
      coarsePointer: media.matches,
      platform: navigator.platform ?? "",
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      userAgent: navigator.userAgent ?? "",
      mobile: userAgentData?.mobile,
    }));
    apply();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
    const legacy = media as MediaQueryList & { addListener?: (cb: () => void) => void; removeListener?: (cb: () => void) => void };
    if (typeof legacy.addListener === "function") {
      legacy.addListener(apply);
      return () => legacy.removeListener?.(apply);
    }
  }, []);
  return supported;
}
