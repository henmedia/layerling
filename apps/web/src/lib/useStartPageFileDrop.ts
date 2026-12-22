"use client";

import { useEffect, useRef, useState } from "react";
import { lylFileAccessSupported, type LylFileHandle } from "@/lib/lylFileAccess";

/*
 * Files dragged onto the start page open as the "Open a design or import geometry" button opens them
 * (Discussion #2971). Without this the browser opened or downloaded a dropped file itself.
 */

type DroppedItem = DataTransferItem & { getAsFileSystemHandle?: () => Promise<unknown> };

/** A drag from outside that carries files; a picture dragged about within the page also says "Files". */
function carriesFiles(event: DragEvent) {
  return Boolean(event.dataTransfer?.types.includes("Files"));
}

/**
 * The file handle of a single dropped design, so that Save can write back into it (#251), where the browser
 * hands one out. Has to be asked for while the drop event runs.
 */
function droppedHandle(event: DragEvent, files: File[]): Promise<LylFileHandle | undefined> {
  if (files.length !== 1 || !/\.(lyl|skf)$/i.test(files[0].name) || !lylFileAccessSupported()) return Promise.resolve(undefined);
  // The list can hold a text entry (the file's address) beside the file itself.
  const item = Array.from(event.dataTransfer?.items ?? []).find((entry) => entry.kind === "file") as DroppedItem | undefined;
  const asked = item?.getAsFileSystemHandle?.();
  if (!asked) return Promise.resolve(undefined);
  return asked.then(
    (handle) => (handle && (handle as { kind?: string }).kind === "file" ? (handle as LylFileHandle) : undefined),
    () => undefined,
  );
}

/**
 * Takes dropped files while `enabled`; the answer is true while files are being dragged over the window. Nothing is
 * taken while a dialog is open.
 */
export function useStartPageFileDrop(enabled: boolean, onFiles: (files: File[], handle?: LylFileHandle) => void) {
  const [dragging, setDragging] = useState(false);
  const onFilesRef = useRef(onFiles);
  onFilesRef.current = onFiles;

  useEffect(() => {
    if (!enabled) return;
    let ownDrag = false;
    // Whether a drop zone further in took the last dragover. The drop itself does not tell: the folder cards and the
    // tabs prevent every drop on them, also one of files, which they never asked for.
    let zoneTakes = false;
    let active = true;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    const show = (over: boolean) => {
      clearTimeout(leaving);
      setDragging(over);
    };
    // A window left open in the editor (the settings leave its Home button free) stays in the page, hidden behind this one.
    const dialogOpen = () => Array.from(document.querySelectorAll('[aria-modal="true"]')).some((dialog) => !dialog.closest(".editor-stage:not(.active)"));
    const onDragStart = () => {
      ownDrag = true;
    };
    // A drag whose source left the page ends without dragend: the next press starts afresh.
    const onOwnDragEnd = () => {
      ownDrag = false;
    };
    // The window lost the focus: a drag of its own that never ended is over, and no sign stays behind.
    const onBlur = () => {
      ownDrag = false;
      show(false);
    };
    const onDragOver = (event: DragEvent) => {
      if (ownDrag || !carriesFiles(event)) return;
      // A drop zone of its own further in (the font window's) has taken the drag already.
      zoneTakes = event.defaultPrevented;
      if (zoneTakes) {
        show(false);
        return;
      }
      // Also with a dialog open, or the browser would open the file in place of the page.
      event.preventDefault();
      const blocked = dialogOpen();
      if (event.dataTransfer) event.dataTransfer.dropEffect = blocked ? "none" : "copy";
      show(!blocked);
    };
    const onDragLeave = (event: DragEvent) => {
      // Leaving the window has no element entered next. Safari names none between elements either, so the sign
      // waits for the drag to show up again before it goes.
      if (event.relatedTarget) return;
      clearTimeout(leaving);
      leaving = setTimeout(() => setDragging(false), 150);
    };
    const onDrop = (event: DragEvent) => {
      show(false);
      if (ownDrag || !carriesFiles(event)) {
        ownDrag = false;
        return;
      }
      if (zoneTakes) return;
      event.preventDefault();
      if (dialogOpen()) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      void droppedHandle(event, files).then((handle) => {
        // The start page may have been left while the handle was asked for.
        if (active) onFilesRef.current(files, handle);
      });
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onOwnDragEnd);
    window.addEventListener("pointerdown", onOwnDragEnd, true);
    window.addEventListener("dragenter", onDragOver);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      active = false;
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("dragend", onOwnDragEnd);
      window.removeEventListener("pointerdown", onOwnDragEnd, true);
      window.removeEventListener("dragenter", onDragOver);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      show(false);
    };
  }, [enabled]);

  return dragging;
}
