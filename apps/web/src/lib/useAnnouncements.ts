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
import { useLanguage } from "@/lib/useLanguage";

const CLOSED_KEY = "layerling.announcementsClosed";

/** The built-in list did not load: asked for again after this long, or, without a connection, only when that is back. */
const BUILT_IN_RETRY_MS = 30_000;

/** The windows are looked at again after an hour at the latest: a timer can sleep along with the computer. */
const LOOK_AGAIN_MS = 60 * 60 * 1000;

/** Nothing changes for longer than this: no timer runs for it, the page is looked at again when it is next shown. */
const LOOK_AHEAD_MS = 21 * 24 * LOOK_AGAIN_MS;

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
 * Those bound to languages (`languages`) come on top of that one, each with a
 * card of its own, while the program speaks one of them.
 */
export function useAnnouncements() {
  const [list, setList] = useState<Announcement[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  // Which one was opened again from the footer: another that comes up meanwhile was not.
  const [reopenedId, setReopenedId] = useState<string | null>(null);
  const [reopenedExtras, setReopenedExtras] = useState<string[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const language = useLanguage();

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

  // The page can stay open for days, a design being edited in it: a window that opens or ends meanwhile, or the day from
  // which a greeting can be hidden, counts then too. Only such a change draws the page anew.
  useEffect(() => {
    if (list.length === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const standing = (at: number) => activeAnnouncements(list, at).map((entry) => `${entry.id} ${isDismissibleAt(entry, at)}`).join("\n");
    const moments = list.flatMap((entry) => [entry.from, entry.until, entry.dismissibleFrom ?? ""]).map((moment) => Date.parse(moment));
    const look = () => {
      const real = Date.now();
      const at = announcementClock(window.location.search, real);
      setNow((seen) => (seen !== null && standing(seen) === standing(at) ? seen : at));
      clearTimeout(timer);
      const next = Math.min(...moments.filter((moment) => moment > at));
      // A time in the address (?announcementAt=) stands still: nothing comes nearer.
      if (at === real && next - at <= LOOK_AHEAD_MS) timer = setTimeout(look, Math.max(1000, Math.min(next - at, LOOK_AGAIN_MS)));
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [list]);

  const all = now === null ? [] : activeAnnouncements(list, now);
  const running = all.filter((entry) => !entry.languages);
  const bound = all.filter((entry) => entry.languages?.includes(language));
  const hidden = (entry: Announcement) => isDismissibleAt(entry, now ?? 0) && closed.includes(entry.id);
  // Of two that run at once the older one comes up when the newest has been hidden.
  const current = running.find((entry) => !(isDismissibleAt(entry, now ?? 0) && closed.includes(entry.id))) ?? running[0] ?? null;
  const dismissible = current !== null && now !== null && isDismissibleAt(current, now);
  const isClosed = current && dismissible ? closed.includes(current.id) : false;
  const reopened = current !== null && reopenedId === current.id;

  const hide = useCallback((id: string) => {
    if (closed.includes(id)) return;
    // With what another tab has hidden since this page was opened.
    const next = [...new Set([...readClosed(), ...closed, id])];
    setClosed(next);
    rememberClosed(next);
  }, [closed]);

  const close = useCallback(() => {
    if (!current || !dismissible) return;
    setReopenedId(null);
    hide(current.id);
  }, [current, dismissible, hide]);

  const extras = bound
    .filter((entry) => !hidden(entry) || reopenedExtras.includes(entry.id))
    .map((entry) => ({
      announcement: entry,
      dismissible: isDismissibleAt(entry, now ?? 0),
      reopened: reopenedExtras[0] === entry.id,
      close: () => {
        setReopenedExtras((ids) => ids.filter((id) => id !== entry.id));
        hide(entry.id);
      },
    }));

  const currentId = current?.id ?? null;
  const hiddenExtras = bound.filter((entry) => hidden(entry) && !reopenedExtras.includes(entry.id)).map((entry) => entry.id);
  const reopen = () => {
    // Only what was closed here comes back, and with it only that scrolls into view.
    if (isClosed) setReopenedId(currentId);
    setReopenedExtras((ids) => [...ids, ...hiddenExtras]);
  };

  return {
    /** The announcement to show now, or null. */
    shown: current && (!isClosed || reopened) ? current : null,
    /** Whether that one can be hidden by now. */
    dismissible,
    /** An announcement that is running but was closed here: the footer offers it again. */
    closedButActive: Boolean(current && isClosed && !reopened) || hiddenExtras.length > 0,
    /** Opened again from the footer: the card scrolls into view. */
    // One card scrolls into view: the upper one, where one of the extras comes back too.
    reopened: reopened && reopenedExtras.length === 0,
    close,
    reopen,
    /** Those for this language only, shown above the one of everyone. */
    extras,
  };
}
