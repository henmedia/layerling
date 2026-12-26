"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { unreadableLibraryName } from "@/lib/backupNotices";
import { t } from "@/lib/i18n";
import { customShapesBackupEntries } from "@/lib/myShapes";

/** Stands for the whole library; its words come when it is told, in the language shown then. */
const WHOLE_LIBRARY = "whole-library";

/** The custom shapes for the hourly backup and what is missing among them: single shapes, or the library as a whole. */
export async function shapesForHourlyBackup() {
  const leftOut: Array<{ id: string; name: string }> = [];
  try {
    return { entries: await customShapesBackupEntries([], leftOut), leftOut };
  } catch {
    return { entries: [], leftOut: [{ id: WHOLE_LIBRARY, name: "" }] };
  }
}

/**
 * The custom shapes the hourly backup could not read, told by name: each once per visit, not every hour. The backup
 * mostly runs while a design is open, so the names wait until `tellNow`: the start page is in front, and no notice
 * stands there whose button is still to be clicked (another notice would take the button away).
 */
export function useShapesLeftOut(tellNow: boolean, tell: (notice: string, keep?: boolean) => void) {
  const toldRef = useRef(new Set<string>());
  const [waiting, setWaiting] = useState<Array<{ id: string; name: string }>>([]);
  const tellRef = useRef(tell);
  tellRef.current = tell;
  useEffect(() => {
    if (!tellNow || waiting.length === 0) return;
    const names = waiting.map((shape) => (shape.id === WHOLE_LIBRARY ? unreadableLibraryName() : shape.name));
    tellRef.current(t("notice.backupSkipped", { count: names.length, names: names.join("; ") }), true);
    setWaiting([]);
  }, [tellNow, waiting]);
  /** What a backup that is written had to leave out. */
  return useCallback((leftOut: ReadonlyArray<{ id: string; name: string }>) => {
    const fresh = leftOut.filter((shape) => !toldRef.current.has(shape.id));
    if (fresh.length === 0) return;
    fresh.forEach((shape) => toldRef.current.add(shape.id));
    setWaiting((shapes) => [...shapes, ...fresh]);
  }, []);
}
