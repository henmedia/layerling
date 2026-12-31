"use client";

import { loadProgramPart } from "@/lib/lazyPanel";
import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import { SnapGridControl } from "@/components/workplane/SnapGridMenu";
import { keepAltFromBrowser } from "@/lib/editorKeyTargets";
import { numberLocale, t, type MessageKey } from "@/lib/i18n";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { isSaveShortcut, isUndoShortcut, pressedKey } from "@/lib/keyPressed";
import { edgePath, snapToEdge } from "@/lib/pictureEdgePath";
import { preparePicture, type PreparedPicture } from "@/lib/pictureTrace";
import { displayShapeName } from "@/lib/shapeCatalog";
import { sketchSheetColors } from "@/lib/sketchSheetColors";
import { useLanguage } from "@/lib/useLanguage";
import { localizedError, localizedThrownError } from "@/lib/userErrors";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import type { VaseSettings } from "@/lib/vase/vase-geometry.mjs";
import { profileEditor, sectionEditor, twistEditor, type VaseDrawingBoard, type VaseDrawingOptions, type VaseEdgeLasso } from "@/lib/vase/vase-editors.mjs";
import { vaseNote } from "@/lib/vaseNotes";
import { applyVaseDrawing, beginVaseDraft, usePendingVase, vaseDrawingAsAsked, vaseDrawingShown, type VaseHold } from "@/lib/vaseDraft";
import { AXIS_ARROW_COLORS, SKETCH_ZERO_LINE_WIDTH } from "@/lib/workplaneGrid";
import { DEFAULT_WORKPLANE_WORKSPACE, snapGridStep } from "@/lib/workplaneSettings";
import { resizedImportedMeshPositions } from "@/lib/workplaneShapes";
import type { GridSize, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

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
  let result: Awaited<ReturnType<typeof import("@/lib/modelImport").importModelFiles>>;
  try {
    const { importModelFiles } = await loadProgramPart(() => import("@/lib/modelImport"));
    result = await importModelFiles([new File([bytes as BlobPart], name)]);
  } catch (error) {
    throw new Error(localizedThrownError(error, t("status.importUnsupported")));
  }
  if (!result?.shapes.length) {
    const reason = result?.failures[0]?.reason;
    throw new Error(reason ? localizedError(reason) : t("status.importUnsupported"));
  }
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
 * the window stay in it - an arrow moves a point, Delete removes one, Alt bends the line, not the vase, and Ctrl+A or Ctrl+X does not reach
 * the design behind it - except saving, undo, redo and the
 * command search. The sheet has the sketch's colours, the user's own among them, and the snap grid field stands at the
 * bottom right as in the editor (Discussion #3091); its step is the window's own and starts switched off.
 */
export function VaseDrawingWindow({
  shape,
  workspace = DEFAULT_WORKPLANE_WORKSPACE,
  disabled,
  onUpdate,
  onInteractionActiveChange,
  onClose,
}: {
  shape: WorkplaneShape;
  /** The design's settings: the sketch's colours, the units and the user's own snap measures. */
  workspace?: WorkplaneWorkspaceSettings;
  disabled: boolean;
  onUpdate: (patch: Partial<WorkplaneShape>) => void;
  onInteractionActiveChange?: (active: boolean) => void;
  onClose: () => void;
}) {
  const language = useLanguage();
  const [mode, setMode] = useState<DrawingMode>("profile");
  const movable = useMovablePanel<HTMLElement>("layerling.editor.vaseDrawingPosition", WINDOW);
  const { panelRef } = movable;
  const [snap, setSnap] = useState<GridSize>("Off");
  const [snapOpen, setSnapOpen] = useState(false);
  const cancelToolRef = useRef<(() => boolean) | null>(null);
  // Escape closes the open snap menu first, then puts down the tool in hand, and only the next one closes the window.
  const closeRef = useRef(onClose);
  closeRef.current = snapOpen
    ? () => setSnapOpen(false)
    : () => {
      if (!cancelToolRef.current?.()) onClose();
    };

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.focus({ preventScroll: true });
    // Stopped on the window itself, before the editor's own shortcuts on the page hear them.
    const onKeyDown = (event: KeyboardEvent) => {
      const search = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && pressedKey(event) === "k";
      if (isSaveShortcut(event) || isUndoShortcut(event) || search) return;
      // Alt bends the line here, as in the sketch; it must not open the browser's menu.
      keepAltFromBrowser(event);
      event.stopPropagation();
      // The Escape that ends an input method's word is not this window's.
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      markEscapeHandled(event);
      closeRef.current();
    };
    panel.addEventListener("keydown", onKeyDown);
    return () => {
      panel.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [panelRef]);

  // A press beside the open snap menu closes it, also one that takes hold of the window: the menu stands on the page and
  // would stay behind.
  useEffect(() => {
    if (!snapOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".snap-menu, .vase-drawing-window .snap-row")) setSnapOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    return () => document.removeEventListener("pointerdown", closeOutside, true);
  }, [snapOpen]);

  const title = t("inspector.vaseDraw");
  // The zero lines take the axis arrows' colours, as in the sketch, unless those are switched off.
  const sheetStyle = {
    ...sketchSheetColors(workspace),
    ...(workspace.showAxes ? { "--zero-x": AXIS_ARROW_COLORS.x, "--zero-y": AXIS_ARROW_COLORS.y, "--zero-width": `${SKETCH_ZERO_LINE_WIDTH}px` } : {}),
  } as CSSProperties;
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
      <div className="vase-drawing vase-drawing-window-body" style={sheetStyle}>
        <div className="vase-drawing-tabs" role="group" aria-label={title}>
          {MODES.map((entry) => (
            <button key={entry.mode} type="button" aria-pressed={mode === entry.mode} onClick={() => setMode(entry.mode)}>
              {t(entry.label)}
            </button>
          ))}
        </div>
        <p className="cylinder-wrap-hint">{t("inspector.vaseDrawHint")}</p>
        <VaseDrawingHost key={`${shape.id}-${mode}-${language}`} mode={mode} shape={shape} snapStep={snapGridStep(snap)} disabled={disabled} onUpdate={onUpdate} onInteractionActiveChange={onInteractionActiveChange} cancelToolRef={cancelToolRef} />
      </div>
      {/* Every change is on the vase already; people look for a way to say they are done (Discussion #3113). */}
      <div className="edge-modifier-footer">
        <SnapGridControl
          units={workspace.units}
          customGrids={workspace.customSnapGrids}
          snap={snap}
          snapOpen={snapOpen}
          onSnapChange={(size) => {
            setSnap(size);
            // The menu goes with the button that had the focus: the keys stay with the window, not with the design behind it.
            panelRef.current?.focus({ preventScroll: true });
          }}
          onSnapOpenChange={setSnapOpen}
        />
        <button type="button" className="primary" onClick={onClose}>
          <Check size={17} aria-hidden="true" />
          {t("inspector.vaseDrawDone")}
        </button>
      </div>
    </aside>,
    document.body,
  );
}

function VaseDrawingHost({
  mode,
  shape,
  snapStep,
  disabled,
  onUpdate,
  onInteractionActiveChange,
  cancelToolRef,
}: {
  mode: DrawingMode;
  shape: WorkplaneShape;
  /** The snap grid's step in mm, 0 = off. */
  snapStep: number;
  disabled: boolean;
  onUpdate: (patch: Partial<WorkplaneShape>) => void;
  onInteractionActiveChange?: (active: boolean) => void;
  cancelToolRef: { current: (() => boolean) | null };
}) {
  const language = useLanguage();
  const hostRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<VaseDrawingBoard | null>(null);
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const snapRef = useRef(snapStep);
  snapRef.current = snapStep;
  const callbacks = useRef({ onUpdate, onInteractionActiveChange });
  callbacks.current = { onUpdate, onInteractionActiveChange };
  // What the board draws: the vase as it was asked for last (vaseDraft.ts), in real millimetres and ahead of it while a
  // drag runs; null until the board is touched again.
  const drawingRef = useRef<VaseSettings | null>(null);
  /** The drag's hold of the vase, until the board lets go; it may be over before that (vaseDraft.ts). */
  const holdRef = useRef<VaseHold | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let frame = 0;
    let alive = true;
    // A step of a drag, or with `last` the drawing as it stays: that body is built off the main thread, and a drag is
    // over once it is there (Discussion #2232), also when the board is gone by then.
    const send = (last: boolean) => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      const hold = holdRef.current;
      if (last) holdRef.current = null;
      // The hold was ended meanwhile, the design perhaps closed: nothing more comes of it.
      if (hold && !hold.live()) return;
      applyVaseDrawing(shapeRef.current, options.get(), callbacks.current.onUpdate, last);
      if (last) hold?.end();
    };
    const options: VaseDrawingOptions = {
      get: () => drawingRef.current ?? (drawingRef.current = vaseDrawingAsAsked(shapeRef.current)),
      set: (patch, setOptions) => {
        if (!alive) return;
        const draft = Boolean(setOptions?.draft);
        if (holdRef.current && !holdRef.current.live()) {
          // That drag is over and its vase built: its end says nothing new, and a move or a change goes on from the vase as it is.
          holdRef.current = null;
          drawingRef.current = null;
          if (!draft && !Object.keys(patch).length) return;
        }
        if (draft && !holdRef.current) {
          holdRef.current = beginVaseDraft(shapeRef.current.id, () => callbacks.current.onInteractionActiveChange?.(false), true);
          callbacks.current.onInteractionActiveChange?.(true);
        }
        drawingRef.current = { ...options.get(), ...patch };
        boardRef.current?.render();
        // One update per frame while dragging; the board itself follows every move.
        if (!draft) send(true);
        else if (!frame) frame = requestAnimationFrame(() => send(false));
      },
      snap: () => snapRef.current,
      tr: (key, params) => t(key as MessageKey, params),
      note: (text) => vaseNote(text),
      locale: numberLocale(),
      readMesh: readMeshTriangles,
      edgeLasso: EDGE_LASSO,
    };
    const board = mode === "profile" ? profileEditor(options) : mode === "section" ? sectionEditor(options) : twistEditor(options);
    boardRef.current = board;
    cancelToolRef.current = () => board.cancelActiveTool?.() ?? false;
    host.replaceChildren(board.el);
    const fitFrame = requestAnimationFrame(() => board.fit());
    return () => {
      cancelToolRef.current = null;
      cancelAnimationFrame(fitFrame);
      // A drag cut short (Escape closes the window, say) ends where it is.
      if (holdRef.current) send(true);
      if (frame) cancelAnimationFrame(frame);
      alive = false;
      // The photo is the board's own: a new board (another tab, the window opened again) starts without it.
      board.dispose();
      boardRef.current = null;
      host.replaceChildren();
    };
  }, [mode, language]);

  // A change from elsewhere (a field, undo, an assistant): the board draws the vase as it is now. What the panel was
  // asked for is drawn once a body of it is on the vase; a change made on the board before that goes on from it.
  const asked = usePendingVase(shape.id);
  useEffect(() => {
    if (holdRef.current?.live()) return;
    drawingRef.current = vaseDrawingShown(shape);
    boardRef.current?.render();
    drawingRef.current = null;
  }, [shape, asked]);

  return <div ref={hostRef} className="vase-drawing-host" inert={disabled ? true : undefined} />;
}
