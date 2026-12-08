"use client";

import { useEffect } from "react";
import { t } from "@/lib/i18n";
import { viewPageReady } from "@/components/workplane/secondViewWindowSupport";

/** The window waits for this before it closes, so a component mounted again at once keeps it. */
let closeTimer: number | undefined;

/**
 * In place of the second view whose code did not load (Antigravity round 22): the window opened from the click says so
 * itself, on its own page, instead of standing empty; the 3D view hears when it is closed, as with the view itself, so
 * its button no longer shows it open. Switched off with that button, the window closes.
 */
export function SecondViewWindowFailed({ popup, onClosed }: { popup: Window; onClosed: () => void }) {
  useEffect(() => {
    // Mounted again at once (React's checks in development): the window stays.
    window.clearTimeout(closeTimer);
    let written = false;
    const check = () => {
      if (popup.closed) {
        window.clearInterval(timer);
        onClosed();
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
      // Switched off with the view's button: the window goes, as the view's own does.
      closeTimer = window.setTimeout(() => {
        if (!popup.closed) popup.close();
      });
    };
  }, [popup, onClosed]);
  return null;
}
