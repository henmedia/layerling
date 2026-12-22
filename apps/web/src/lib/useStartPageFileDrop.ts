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
  const item = event.dataTransfer?.items?.[0] as DroppedItem | undefined;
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
    const dialogOpen = () => Boolean(document.querySelector('[aria-modal="true"]'));
    const onDragStart = () => {
      ownDrag = true;
    };
    // A drag whose source left the page ends without dragend: the next press starts afresh.
    const onOwnDragEnd = () => {
      ownDrag = false;
    };
    const onDragOver = (event: DragEvent) => {
      if (ownDrag || !carriesFiles(event)) return;
      // A drop zone of its own further in (the font window's) has taken the drag already.
      if (event.defaultPrevented) {
        setDragging(false);
        return;
      }
      // Also with a dialog open, or the browser would open the file in place of the page.
      event.preventDefault();
      const blocked = dialogOpen();
      if (event.dataTransfer) event.dataTransfer.dropEffect = blocked ? "none" : "copy";
      setDragging(!blocked);
    };
    const onDragLeave = (event: DragEvent) => {
      // Only leaving the window itself has no element entered next.
      if (!event.relatedTarget) setDragging(false);
    };
    const onDrop = (event: DragEvent) => {
      setDragging(false);
      if (ownDrag || !carriesFiles(event)) {
        ownDrag = false;
        return;
      }
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (dialogOpen()) return;
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;
      void droppedHandle(event, files).then((handle) => onFilesRef.current(files, handle));
    };
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onOwnDragEnd);
    window.addEventListener("pointerdown", onOwnDragEnd, true);
    window.addEventListener("dragenter", onDragOver);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("dragend", onOwnDragEnd);
      window.removeEventListener("pointerdown", onOwnDragEnd, true);
      window.removeEventListener("dragenter", onDragOver);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
      setDragging(false);
    };
  }, [enabled]);

  return dragging;
}
