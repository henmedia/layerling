"use client";

import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import { viewPageReady } from "@/components/workplane/secondViewWindowSupport";

/** Pending close timers keyed by popup Window, so a rapid unmount+remount reusing the same window cancels only its own close. */
const pendingCloseTimers = new WeakMap<Window, number>();

/**
 * In place of the second view whose code did not load (Antigravity round 22): the window opened from the click says so
 * itself, on its own page, instead of standing empty; the 3D view hears when it is closed, as with the view itself, so
 * its button no longer shows it open. Switched off with that button, the window closes.
 */
export function SecondViewWindowFailed({ popup, onClosed }: { popup: Window; onClosed: () => void }) {
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  useEffect(() => {
    // Mounted again at once (React's checks in development): the window stays.
    const pendingClose = pendingCloseTimers.get(popup);
    if (pendingClose !== undefined) {
      window.clearTimeout(pendingClose);
      pendingCloseTimers.delete(popup);
    }
    const closeWithEditor = () => {
      if (!popup.closed) popup.close();
    };
    window.addEventListener("pagehide", closeWithEditor);
    let written = false;
    const check = () => {
      if (popup.closed) {
        window.clearInterval(timer);
        onClosedRef.current();
        return;
      }
      if (written || !viewPageReady(popup)) return;
      try {
        const text = popup.document.querySelector("p") ?? popup.document.body.appendChild(popup.document.createElement("p"));
        text.textContent = t("lazyPanel.failed");
        text.setAttribute("role", "alert");
        written = true;
      } catch {
        // A window whose page cannot be reached keeps what it shows.
      }
    };
    const timer = window.setInterval(check, 300);
    check();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", closeWithEditor);
      // Switched off with the view's button: the window goes, as the view's own does.
      const closeTimer = window.setTimeout(() => {
        if (pendingCloseTimers.get(popup) === closeTimer) pendingCloseTimers.delete(popup);
        if (!popup.closed) popup.close();
      });
      pendingCloseTimers.set(popup, closeTimer);
    };
  }, [popup]);
  return null;
}
