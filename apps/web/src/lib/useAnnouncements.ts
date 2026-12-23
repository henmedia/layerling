"use client";

import { useCallback, useEffect, useState } from "react";
import {
  activeAnnouncements,
  announcementClock,
  bundledAnnouncementList,
  fetchAnnouncements,
  isDismissibleAt,
  type Announcement,
} from "@/lib/announcements";

const CLOSED_KEY = "layerling.announcementsClosed";

/** The built-in list did not load: asked for again after this long, or, without a connection, only when that is back. */
const BUILT_IN_RETRY_MS = 30_000;

/** NEXT_PUBLIC_ANNOUNCEMENTS=off: whoever runs an installation can keep the announcements away. */
const SWITCHED_OFF = process.env.NEXT_PUBLIC_ANNOUNCEMENTS?.trim().toLowerCase() === "off";

function readClosed(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(CLOSED_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function rememberClosed(ids: string[]) {
  try {
    window.localStorage.setItem(CLOSED_KEY, JSON.stringify(ids.slice(-50)));
  } catch {
    // Without storage the announcement comes back with the next visit, which is harmless.
  }
}

/**
 * The announcement the start page shows: the newest one whose window is open
 * and that this browser has not closed. The built-in list answers first; a
 * released copy then reads the live list from GitHub and takes that instead,
 * so the author can add or correct one without a release. While developing,
 * the built-in file is the one being edited, so it is not overruled.
 */
export function useAnnouncements() {
  const [list, setList] = useState<Announcement[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  const [reopened, setReopened] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (SWITCHED_OFF) return;
    setClosed(readClosed());
    setNow(announcementClock(window.location.search, Date.now()));
    let cancelled = false;
    // A list is there: the built-in one no longer replaces it, as the live one may be the first to arrive.
    let answered = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const askNoMore = () => {
      clearTimeout(retry);
      window.removeEventListener("online", loadBuiltIn);
    };
    const loadBuiltIn = () => {
      askNoMore();
      bundledAnnouncementList().then(
        (builtIn) => {
          if (cancelled || answered) return;
          answered = true;
          setList(builtIn);
        },
        () => {
          if (cancelled || answered) return;
          if (navigator.onLine !== false) retry = setTimeout(loadBuiltIn, BUILT_IN_RETRY_MS);
          window.addEventListener("online", loadBuiltIn);
        },
      );
    };
    loadBuiltIn();
    if (process.env.NODE_ENV !== "development") {
      void fetchAnnouncements().then((live) => {
        if (cancelled || !live) return;
        answered = true;
        askNoMore();
        setList(live);
      });
    }
    return () => {
      cancelled = true;
      askNoMore();
    };
  }, []);

  const current = now === null ? null : activeAnnouncements(list, now)[0] ?? null;
  const dismissible = current !== null && now !== null && isDismissibleAt(current, now);
  const isClosed = current && dismissible ? closed.includes(current.id) : false;

  const close = useCallback(() => {
    if (!current || !dismissible) return;
    setReopened(false);
    if (closed.includes(current.id)) return;
    const next = [...closed, current.id];
    setClosed(next);
    rememberClosed(next);
  }, [closed, current, dismissible]);

  const reopen = useCallback(() => setReopened(true), []);

  return {
    /** The announcement to show now, or null. */
    shown: current && (!isClosed || reopened) ? current : null,
    /** Whether that one can be hidden by now. */
    dismissible,
    /** An announcement that is running but was closed here: the footer offers it again. */
    closedButActive: Boolean(current && isClosed && !reopened),
    /** Opened again from the footer: the card scrolls into view. */
    reopened,
    close,
    reopen,
  };
}
