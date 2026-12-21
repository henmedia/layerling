"use client";

import { loadProgramPart } from "@/lib/lazyPanel";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { numberLocale, t, type MessageKey } from "@/lib/i18n";
import { edgePath, snapToEdge } from "@/lib/pictureEdgePath";
import { preparePicture, type PreparedPicture } from "@/lib/pictureTrace";
import { displayShapeName } from "@/lib/shapeCatalog";
import { useLanguage } from "@/lib/useLanguage";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import type { VaseSettings } from "@/lib/vase/vase-geometry.mjs";
import { profileEditor, sectionEditor, twistEditor, type VaseDrawingBoard, type VaseDrawingOptions, type VaseEdgeLasso } from "@/lib/vase/vase-editors.mjs";
import { vaseNote } from "@/lib/vaseNotes";
import { vaseDrawingPatch, vaseDrawingPatchOffThread, vaseDrawingSettings } from "@/lib/vaseShape";
import { resizedImportedMeshPositions } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type DrawingMode = "profile" | "section" | "twist";

const MODES: Array<{ mode: DrawingMode; label: MessageKey }> = [
  { mode: "profile", label: "vaseDraw.tabProfile" },
  { mode: "section", label: "vaseDraw.tabSection" },
  { mode: "twist", label: "vaseDraw.tabTwist" },
];

/**
 * A mesh file read the way the import window reads it, as triangles in the vase tool's frame
 * (z up): the drawing board takes a model vase's body form off it.
 */
async function readMeshTriangles(name: string, bytes: Uint8Array) {
  // The reading of model files loads when a file is read, not with the inspector (Antigravity round 22).
  const { importModelFiles } = await loadProgramPart(() => import("@/lib/modelImport"));
  const result = await importModelFiles([new File([bytes as BlobPart], name)]);
  if (!result?.shapes.length) throw new Error(result?.failures[0]?.reason ?? t("status.importUnsupported"));
  const soup: number[] = [];
  for (const shape of result.shapes) {
    const positions = resizedImportedMeshPositions(shape);
    const lift = shape.elevation ?? 0;
    // The editor's y is up; the vase tool's z is.
    for (let i = 0; i + 2 < positions.length; i += 3) soup.push(positions[i] + shape.x, -(positions[i + 2] + shape.z), positions[i + 1] + lift);
  }
  return soup;
}

/** Trace's magnetic lasso in the vase drawing: the sketch's way along a picture's edges (pictureEdgePath), on the photo. */
const EDGE_LASSO: VaseEdgeLasso = {
  prepare: (pixels) => preparePicture(pixels),
  snap: (photo, [x, y]) => {
    const spot = snapToEdge(photo as PreparedPicture, { x, y });
    return [spot.x, spot.y];
  },
  path: (photo, [fromX, fromY], [toX, toY]) => edgePath(photo as PreparedPicture, { x: fromX, y: fromY }, { x: toX, y: toY }).map((point): [number, number] => [point.x, point.y]),
};

/** Where the window stands in the editor area, remembered in this browser. */
const WINDOW: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  area: (panel) => panel.ownerDocument.querySelector<HTMLElement>(".workplane-stage"),
};

/**
 * The vase tool's drawing boards in a window of their own over the editor: the vase's body form from the side, its
 * cross-section from above and its twist up the height, in real millimetres, as large as the window. It moves by its
 * title bar and grows from its corner; the vase in the view follows every change. A drag is one step of undo; while
 * it lasts the vase is shown roughly (draft quality), at its end in full, built off the main thread. Keys pressed in
 * the window stay in it - an arrow moves a point, Delete removes one, not the vase - except shortcuts with Ctrl or Cmd
 * (undo).
 */
export function VaseDrawingWindow({
  shape,
  disabled,
  onUpdate,
  onInteractionActiveChange,
  onClose,
}: {
  shape: WorkplaneShape;
  disabled: boolean;
  onUpdate: (patch: Partial<WorkplaneShape>) => void;
  onInteractionActiveChange?: (active: boolean) => void;
  onClose: () => void;
}) {
  const language = useLanguage();
  const [mode, setMode] = useState<DrawingMode>("profile");
  const movable = useMovablePanel<HTMLElement>("layerling.editor.vaseDrawingPosition", WINDOW);
  const { panelRef } = movable;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.focus({ preventScroll: true });
    // Stopped on the window itself, before the editor's own shortcuts on the page hear them.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey) return;
      event.stopPropagation();
      if (event.key === "Escape") closeRef.current();
    };
    panel.addEventListener("keydown", onKeyDown);
    return () => {
      panel.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [panelRef]);

  const title = t("inspector.vaseDraw");
  return createPortal(
    <aside
      ref={movable.panelRef}
      className={`edge-modifier-panel vase-drawing-window ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
    >
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{displayShapeName(shape)}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="vase" />
          <button type="button" aria-label={t("inspector.vaseDrawClose")} title={t("inspector.vaseDrawClose")} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
      </div>
      <div className="vase-drawing vase-drawing-window-body">
        <div className="vase-drawing-tabs" role="group" aria-label={title}>
          {MODES.map((entry) => (
            <button key={entry.mode} type="button" aria-pressed={mode === entry.mode} onClick={() => setMode(entry.mode)}>
              {t(entry.label)}
            </button>
          ))}
        </div>
        <p className="cylinder-wrap-hint">{t("inspector.vaseDrawHint")}</p>
        <VaseDrawingHost key={`${mode}-${language}`} mode={mode} shape={shape} disabled={disabled} onUpdate={onUpdate} onInteractionActiveChange={onInteractionActiveChange} />
      </div>
    </aside>,
    document.body,
  );
}

// Shared by the boards of all tabs: a change sent from one board makes a build still running for another one stale, and
// the drags under way tell whether a board that is left may end the interaction (Discussion #2232).
let latestSent = 0;
let liveDrags = 0;
// The boards that were left while the end of their drag was still being built: when a newer change from the window is
// on the vase, their wait is over (it would only end at the 8 s limit of the older build).
const leftBoards = new Set<() => boolean>();

function VaseDrawingHost({
  mode,
  shape,
  disabled,
  onUpdate,
  onInteractionActiveChange,
}: {
  mode: DrawingMode;
  shape: WorkplaneShape;
  disabled: boolean;
  onUpdate: (patch: Partial<WorkplaneShape>) => void;
  onInteractionActiveChange?: (active: boolean) => void;
}) {
  const language = useLanguage();
  const hostRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<VaseDrawingBoard | null>(null);
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const callbacks = useRef({ onUpdate, onInteractionActiveChange });
  callbacks.current = { onUpdate, onInteractionActiveChange };
  // What the board draws: the vase's settings in real millimetres, ahead of the shape while a drag runs.
  const drawingRef = useRef<VaseSettings | null>(null);
  const dragRef = useRef<{ quality: string } | null>(null);
  // Every change sent counts up (`latestSent`, across the tabs): a body built for an older one is not handed on.
  // `releasing` while the end of a drag waits for its body, which may outlast the board (the window closed): the drag
  // ends only once it is on the vase.
  const releasingRef = useRef(false);
  const setDrag = (value: { quality: string } | null) => {
    if (value && !dragRef.current) liveDrags += 1;
    if (!value && dragRef.current) liveDrags -= 1;
    dragRef.current = value;
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let frame = 0;
    let alive = true;
    // Ends this board's drag; true when there was one.
    const release = () => {
      leftBoards.delete(release);
      releasingRef.current = false;
      if (!dragRef.current) return false;
      setDrag(null);
      return true;
    };
    const send = (draft: boolean) => {
      frame = 0;
      const drawing = drawingRef.current;
      if (!drawing) return;
      const sent = ++latestSent;
      if (draft) {
        // A step of the drag, built coarse: quick enough to build here.
        releasingRef.current = false;
        callbacks.current.onUpdate(vaseDrawingPatch(shapeRef.current, { ...drawing, quality: "entwurf" }));
        return;
      }
      // The vase in its own detail takes a moment to build: it is built off the main thread and handed on when it is
      // there (Discussion #2232). A drag ends then, so its steps and its end are one step to undo.
      releasingRef.current = dragRef.current !== null;
      const quality = dragRef.current?.quality ?? drawing.quality;
      // Bind the update callback to the shape being built so switching vases while a build runs never writes to the new vase.
      const targetUpdate = callbacks.current.onUpdate;
      vaseDrawingPatchOffThread(shapeRef.current, { ...drawing, quality }, (patch) => {
        // A newer change came in the meantime (another drag began, or another tab): that one follows. A board that was
        // left still ends its own drag, unless another one is under way.
        if (sent !== latestSent) {
          if (!alive && release() && liveDrags === 0) callbacks.current.onInteractionActiveChange?.(false);
          return;
        }
        targetUpdate(patch);
        // This one is on the vase: the boards left before it have nothing more to wait for.
        let ended = false;
        for (const left of [...leftBoards]) ended = left() || ended;
        if (release()) ended = true;
        if (ended && liveDrags === 0) callbacks.current.onInteractionActiveChange?.(false);
      });
    };
    const options: VaseDrawingOptions = {
      get: () => drawingRef.current ?? (drawingRef.current = vaseDrawingSettings(shapeRef.current)),
      set: (patch, setOptions) => {
        const current = options.get();
        const draft = Boolean(setOptions?.draft);
        if (draft && (!dragRef.current || releasingRef.current)) {
          // A body still being built for an older drag (in another tab, or in this one) is let go: this drag is newer.
          latestSent += 1;
          releasingRef.current = false;
          if (!dragRef.current) {
            setDrag({ quality: current.quality });
            callbacks.current.onInteractionActiveChange?.(true);
          }
        }
        drawingRef.current = { ...current, ...patch };
        boardRef.current?.render();
        if (draft) {
          // One update per frame while dragging; the board itself follows every move.
          if (!frame) frame = requestAnimationFrame(() => send(true));
          return;
        }
        if (frame) cancelAnimationFrame(frame);
        send(false);
      },
      tr: (key, params) => t(key as MessageKey, params),
      note: (text) => vaseNote(text),
      locale: numberLocale(),
      readMesh: readMeshTriangles,
      edgeLasso: EDGE_LASSO,
    };
    const board = mode === "profile" ? profileEditor(options) : mode === "section" ? sectionEditor(options) : twistEditor(options);
    boardRef.current = board;
    host.replaceChildren(board.el);
    const fitFrame = requestAnimationFrame(() => board.fit());
    return () => {
      cancelAnimationFrame(fitFrame);
      if (frame) cancelAnimationFrame(frame);
      // A drag whose end is being built ends when that is on the vase; one that was cut short ends here.
      alive = false;
      if (dragRef.current && releasingRef.current) leftBoards.add(release);
      else if (release() && liveDrags === 0) callbacks.current.onInteractionActiveChange?.(false);
      // The photo is the board's own: a new board (another tab, the window opened again) starts without it.
      board.dispose();
      boardRef.current = null;
      host.replaceChildren();
    };
  }, [mode, language]);

  // A change from elsewhere (a field, undo, an assistant): the board draws the vase as it is now.
  useEffect(() => {
    if (dragRef.current) return;
    drawingRef.current = vaseDrawingSettings(shape);
    boardRef.current?.render();
  }, [shape]);

  return <div ref={hostRef} className="vase-drawing-host" inert={disabled ? true : undefined} />;
}
