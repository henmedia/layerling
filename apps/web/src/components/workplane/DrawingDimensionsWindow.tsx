"use client";

import { Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { GuideHelpLink } from "@/components/GuideHelpLink";
import {
  dimensionRoom,
  dimensionValue,
  drawingDimensionPrimitives,
  drawingSnapTargets,
  formatDimension,
  resolveDrawingDimensions,
  toStoredFrame,
  toViewFrame,
  type DimensionPrimitive,
  type DimensionView,
  type DrawingSnapTargets,
} from "@/lib/drawingDimensions";
import { MAX_DRAWING_DIMENSIONS, type DrawingDimension, type DrawingDimensionKind } from "@/lib/drawingInfo";
import { drawingLabelsInLanguage } from "@/lib/drawingLabels";
import type { DrawingPoint } from "@/lib/drawingProjection";
import { editorWindowHome } from "@/lib/editorKeyTargets";
import { t, type MessageKey } from "@/lib/i18n";
import { pressedKey } from "@/lib/keyPressed";
import { useLanguage } from "@/lib/useLanguage";
import { localizedError } from "@/lib/userErrors";
import { useModalDialog } from "@/lib/useModalDialog";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";

type ViewId = DimensionView["id"];
type Orientation = "auto" | "horizontal" | "vertical" | "aligned";
/** The views of the drawing the window shows, and whether they are only of the selection. */
export type DrawingDimensionSource = { views: DimensionView[]; selection: boolean };

/** What the next click finishes: the second point, or where the line (or a bore's label) goes. */
type Pending = { a: DrawingPoint; b?: DrawingPoint; diameter?: number };
/** What lies under the pointer: a corner or bore centre, a bore's rim, a straight edge or a dimension of the list. */
type Hit =
  | { kind: "point"; at: DrawingPoint }
  | { kind: "rim"; center: DrawingPoint; diameter: number }
  | { kind: "edge"; a: DrawingPoint; b: DrawingPoint }
  | { kind: "dimension"; index: number };

/** Whether two hits are the same, so moving the pointer along one edge does not draw the window again. */
function sameHit(a: Hit | null, b: Hit | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind === "point" && b.kind === "point") return a.at[0] === b.at[0] && a.at[1] === b.at[1];
  if (a.kind === "rim" && b.kind === "rim") return a.center[0] === b.center[0] && a.center[1] === b.center[1] && a.diameter === b.diameter;
  if (a.kind === "edge" && b.kind === "edge") return a.a[0] === b.a[0] && a.a[1] === b.a[1] && a.b[0] === b.b[0] && a.b[1] === b.b[1];
  return a.kind === "dimension" && b.kind === "dimension" && a.index === b.index;
}

const WINDOW: MovablePanelOptions = {
  floatingStyle: { right: "auto", bottom: "auto" },
  area: (panel) => panel.ownerDocument.querySelector<HTMLElement>(".workplane-stage"),
};

const ORIENTATIONS: Array<{ value: Orientation; label: MessageKey }> = [
  { value: "auto", label: "drawingDimensions.auto" },
  { value: "horizontal", label: "drawingDimensions.horizontal" },
  { value: "vertical", label: "drawingDimensions.vertical" },
  { value: "aligned", label: "drawingDimensions.aligned" },
];
const KIND_SIGN: Record<DrawingDimensionKind, string> = { horizontal: "↔", vertical: "↕", aligned: "⤢", diameter: "Ø" };
/** How close to a corner, rim or edge a click counts, in screen pixels. */
const HIT_PIXELS = 9;

const distance = (a: DrawingPoint, b: DrawingPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function distanceToSegment(p: DrawingPoint, a: DrawingPoint, b: DrawingPoint) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const s = length ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) : 0;
  return distance(p, [a[0] + dx * s, a[1] + dy * s]);
}

/**
 * The dimension the pending points make with the pointer where it is now. With `auto`, the pointer chooses as in a CAD
 * program: beside the two points it measures up and down, above or below them across, between them straight from one
 * to the other. A direction that would measure nothing (two points on one level, measured up) is never made.
 */
function previewDimension(view: ViewId, pending: Pending, pointer: DrawingPoint, orientation: Orientation): DrawingDimension | null {
  // `at` keeps the bore's diameter: it draws the preview, and tells a bore from another round the same centre.
  if (pending.diameter !== undefined) return { view, kind: "diameter", a: pending.a, b: pointer, at: pending.diameter };
  const { a, b } = pending;
  if (!b) return null;
  let kind: DrawingDimensionKind = orientation === "auto" ? "aligned" : orientation;
  if (orientation === "auto") {
    const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
    const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    const outsideX = pointer[0] < x0 ? x0 - pointer[0] : pointer[0] > x1 ? pointer[0] - x1 : 0;
    const outsideY = pointer[1] < y0 ? y0 - pointer[1] : pointer[1] > y1 ? pointer[1] - y1 : 0;
    if (outsideX > 0 || outsideY > 0) kind = outsideY >= outsideX ? "horizontal" : "vertical";
    if (dimensionValue({ kind, a, b }) === null) kind = kind === "horizontal" ? "vertical" : "horizontal";
    // Two points straight above or beside each other: aligned is the same as the one way that measures.
    if (kind === "aligned" && (Math.abs(a[0] - b[0]) < 0.005 || Math.abs(a[1] - b[1]) < 0.005)) kind = Math.abs(a[1] - b[1]) < 0.005 ? "horizontal" : "vertical";
  }
  if (dimensionValue({ kind, a, b }) === null) return null;
  let at = 0;
  if (kind === "horizontal") at = pointer[1];
  else if (kind === "vertical") at = pointer[0];
  else {
    const length = distance(a, b);
    at = ((pointer[0] - a[0]) * -(b[1] - a[1]) + (pointer[1] - a[1]) * (b[0] - a[0])) / length;
  }
  return { view, kind, a, b, at };
}

/**
 * The window to put dimensions of one's own on the 2D drawing (forum, Lofo 628562): one view at a time, large, the
 * corners and bores to click on. Two corners or bores, or one straight edge, then a click where the dimension line
 * goes; a click on a bore's rim, then one where its label goes, gives its diameter. The dimensions belong to the
 * design and are kept with it at once (drawingInfo.ts); the drawing draws exactly these. Keys pressed in the window
 * stay in it: Escape cancels the dimension begun (then closes), Delete removes the chosen one, Ctrl+Z takes the last
 * change back - the window's own, not the design's.
 */
export function DrawingDimensionsWindow({
  load,
  sourceKey,
  dimensions,
  onChange,
  onClose,
}: {
  /** Draws the views of what the 2D export would draw now; throws with the reason when there is nothing to draw. */
  load: () => Promise<DrawingDimensionSource>;
  /** Changes when what the export draws changes: the views are drawn again. */
  sourceKey: unknown;
  dimensions: readonly DrawingDimension[];
  onChange: (dimensions: DrawingDimension[]) => void;
  onClose: () => void;
}) {
  useLanguage();
  const labels = drawingLabelsInLanguage();
  const movable = useMovablePanel<HTMLElement>("layerling.editor.drawingDimensionsPosition", WINDOW);
  const { panelRef } = movable;
  const [source, setSource] = useState<DrawingDimensionSource | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewId, setViewId] = useState<ViewId>("F");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [pending, setPending] = useState<Pending | null>(null);
  const [pointer, setPointer] = useState<DrawingPoint | null>(null);
  const [hover, setHover] = useState<Hit | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const undoRef = useRef<DrawingDimension[][]>([]);
  const svgRef = useRef<SVGSVGElement>(null);

  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    // What the export draws changed (another body picked in the view): a dimension begun on the old views would join
    // a corner of what was drawn before to one of what is drawn now.
    setPending(null);
    setHover(null);
    // After the window is painted: drawing the views takes a moment on a large part.
    const timer = window.setTimeout(() => {
      loadRef.current().then(
        (next) => {
          if (cancelled) return;
          setSource(next);
          setPending(null);
        },
        (error: unknown) => {
          if (cancelled) return;
          // The old views no longer say which dimensions fit: they would offer to remove the wrong ones as stale.
          setSource(null);
          setPending(null);
          setLoadError(localizedError(error instanceof Error ? error.message : String(error)));
        },
      );
    }, 30);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [sourceKey]);

  const change = useCallback((next: DrawingDimension[]) => {
    undoRef.current.push([...dimensions]);
    if (undoRef.current.length > 100) undoRef.current.shift();
    onChange(next);
  }, [dimensions, onChange]);

  const views = useMemo(() => source?.views ?? [], [source]);
  const view = views.find((entry) => entry.id === viewId) ?? views[0] ?? null;
  const targets = useMemo<Map<ViewId, DrawingSnapTargets>>(() => new Map(views.map((entry) => [entry.id, drawingSnapTargets(entry)])), [views]);
  const target = view ? targets.get(view.id) ?? null : null;
  // Which of the design's dimensions fit the views as they are now, each with what it measures.
  const fitting = useMemo(() => (views.length ? resolveDrawingDimensions(views, dimensions, targets).each : dimensions.map(() => null)), [dimensions, targets, views]);
  const staleCount = views.length ? fitting.filter((entry) => !entry).length : 0;

  const preview = view && pending && pointer ? previewDimension(view.id, pending, pointer, orientation) : null;
  // The view's lines, hidden ones first so the visible ones are drawn over them: sorted once per view, not per move.
  const drawnLines = useMemo(() => (view ? [...view.projection.lines].sort((a, b) => Number(b.hidden) - Number(a.hidden)) : []), [view]);

  // Screen pixels per mm of the board, measured once it is shown and whenever it changes size.
  const [pixelsPerMm, setPixelsPerMm] = useState(0);
  const boardShown = Boolean(view && source);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => setPixelsPerMm(Math.abs(svg.getScreenCTM()?.a ?? 0));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [boardShown, viewId]);
  // A move reads the board's matrix once and hands it on (Antigravity round 25).
  const scale = (matrix = svgRef.current?.getScreenCTM()) => (matrix ? Math.abs(matrix.a) || 1 : pixelsPerMm || 1);
  /** The pointer in the stored frame of the view shown. */
  const toStored = (event: { clientX: number; clientY: number }, matrix = svgRef.current?.getScreenCTM()): DrawingPoint | null => {
    if (!svgRef.current || !matrix || !view) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return toStoredFrame(view.projection, [point.x, point.y]);
  };

  const hitAt = (at: DrawingPoint, wantPoint: boolean, matrix?: DOMMatrix | null): Hit | null => {
    if (!target || !view) return null;
    const reach = HIT_PIXELS / scale(matrix ?? undefined);
    const points = [...target.points, ...target.bores.map((bore) => bore.center)];
    let best: DrawingPoint | null = null;
    for (const point of points) if (distance(point, at) <= reach && (!best || distance(point, at) < distance(best, at))) best = point;
    if (best) return { kind: "point", at: best };
    if (wantPoint) return null;
    // Of bores round one centre (a counterbore's pocket and its shaft) the rim nearest the pointer, not the first listed.
    let rim: (typeof target.bores)[number] | undefined;
    let rimGap = Infinity;
    for (const bore of target.bores) {
      const gap = Math.abs(distance(bore.center, at) - bore.diameter / 2);
      if (gap <= reach && gap < rimGap) {
        rim = bore;
        rimGap = gap;
      }
    }
    if (rim) return { kind: "rim", center: rim.center, diameter: rim.diameter };
    const edge = target.edges
      .map((entry) => ({ entry, gap: distanceToSegment(at, entry.a, entry.b) }))
      .filter(({ gap }) => gap <= reach)
      .sort((a, b) => Number(a.entry.hidden) - Number(b.entry.hidden) || a.gap - b.gap)[0];
    if (edge) return { kind: "edge", a: edge.entry.a, b: edge.entry.b };
    // A dimension of the list, by its lines and number.
    const viewAt = toViewFrame(view.projection, at);
    for (let index = dimensions.length - 1; index >= 0; index -= 1) {
      const dimension = fitting[index];
      if (!dimension || dimension.view !== view.id) continue;
      for (const primitive of drawingDimensionPrimitives(view.projection, dimension)) {
        if (primitive.kind === "line" ? distanceToSegment(viewAt, primitive.a, primitive.b) <= reach : distance(viewAt, primitive.at) <= reach * 2.5) return { kind: "dimension", index };
      }
    }
    return null;
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const matrix = svgRef.current?.getScreenCTM();
    const at = toStored(event, matrix);
    if (!at) return;
    // The board's scale changes when dimensions widen it: the marks keep their size on screen.
    const current = scale(matrix);
    if (Math.abs(current - pixelsPerMm) > 1e-3) setPixelsPerMm(current);
    const needsPoint = Boolean(pending && !pending.b && pending.diameter === undefined);
    const hit = pending?.b || pending?.diameter !== undefined ? null : hitAt(at, needsPoint, matrix);
    setHover((before) => (sameHit(before, hit) ? before : hit));
    // Only a dimension being made follows the pointer; without one the window stays as it is.
    setPointer(pending ? at : null);
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0 || !view) return;
    const at = toStored(event);
    if (!at) return;
    event.preventDefault();
    panelRef.current?.focus({ preventScroll: true });
    if (pending && (pending.b || pending.diameter !== undefined)) {
      const made = previewDimension(view.id, pending, at, orientation);
      if (made && dimensions.length < MAX_DRAWING_DIMENSIONS) {
        change([...dimensions, made]);
        setChosen(dimensions.length);
      }
      setPending(null);
      return;
    }
    if (pending) {
      const hit = hitAt(at, true);
      if (hit?.kind === "point" && distance(hit.at, pending.a) > 0.005) setPending({ a: pending.a, b: hit.at });
      return;
    }
    const hit = hitAt(at, false);
    setChosen(hit?.kind === "dimension" ? hit.index : null);
    if (hit?.kind === "point") setPending({ a: hit.at });
    else if (hit?.kind === "rim") setPending({ a: hit.center, diameter: hit.diameter });
    else if (hit?.kind === "edge") setPending({ a: hit.a, b: hit.b });
    // The new dimension follows the pointer from here, before it moves.
    if (hit?.kind === "point" || hit?.kind === "rim" || hit?.kind === "edge") setPointer(at);
  };

  const remove = useCallback((index: number) => {
    change(dimensions.filter((_, i) => i !== index));
    setChosen(null);
  }, [change, dimensions]);

  // Keys stay in the window, before the editor's own shortcuts on the page hear them.
  const keys = useRef({ pending, chosen, remove, onClose, dimensions, onChange });
  keys.current = { pending, chosen, remove, onClose, dimensions, onChange };
  // A window that holds the keys, as the guide does (aria-modal, useModalDialog): Ctrl+D, Ctrl+X, Ctrl+A, and Delete
  // after a click beside the window, went on to the editor and changed the design behind it (Antigravity round 28).
  // Escape from outside it steps back as Escape inside does.
  useModalDialog(panelRef, {
    ownEscapeInside: true,
    onEscape: () => {
      const current = keys.current;
      if (current.pending) setPending(null);
      else if (current.chosen !== null) setChosen(null);
      else current.onClose();
    },
  });
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      // A key of a composition belongs to the field alone: not to this window, nor to the editor behind it.
      if (event.isComposing || event.keyCode === 229) {
        event.stopPropagation();
        return;
      }
      const current = keys.current;
      const typing = event.target instanceof HTMLElement && event.target.matches("input, select, textarea");
      // Without Alt: Ctrl+Alt is AltGr on many keyboards. By the letter typed, so it follows the keyboard layout.
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && pressedKey(event) === "z") {
        event.preventDefault();
        event.stopPropagation();
        const previous = undoRef.current.pop();
        if (previous) current.onChange(previous);
        setChosen(null);
        setPending(null);
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      event.stopPropagation();
      if (event.key === "Escape") {
        if (current.pending) setPending(null);
        else if (current.chosen !== null) setChosen(null);
        else current.onClose();
      } else if ((event.key === "Delete" || event.key === "Backspace") && !typing && current.chosen !== null) {
        event.preventDefault();
        current.remove(current.chosen);
      }
    };
    panel.addEventListener("keydown", onKeyDown);
    return () => {
      panel.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [panelRef]);

  // The board shows the view with room for its dimensions and the overall sizes the sheet always has.
  const board = useMemo(() => {
    if (!view) return null;
    const p = view.projection;
    const overall: DrawingDimension[] = [
      { view: view.id, kind: "horizontal", a: [0, 0], b: [p.width, 0], at: -10 },
      { view: view.id, kind: "vertical", a: [p.width, 0], b: [p.width, p.height], at: p.width + 10 },
    ];
    const overallPrimitives = overall.flatMap((dimension) => drawingDimensionPrimitives(p, dimension));
    const own = fitting.flatMap((dimension, index) => (dimension && dimension.view === view.id ? [{ index, primitives: drawingDimensionPrimitives(p, dimension) }] : []));
    const room = dimensionRoom(p, [...overallPrimitives, ...own.flatMap((entry) => entry.primitives)]);
    const pad = Math.max(12, Math.max(p.width, p.height) * 0.25);
    const x0 = -p.width / 2 - room.left - pad, y0 = -p.height / 2 - room.top - pad;
    const width = p.width + room.left + room.right + pad * 2, height = p.height + room.top + room.bottom + pad * 2;
    return { viewBox: `${x0} ${y0} ${width} ${height}`, overallPrimitives, own };
  }, [fitting, view]);

  const drawPrimitives = (primitives: readonly DimensionPrimitive[], className: string, key: string) => primitives.map((primitive, i) => (primitive.kind === "line"
    ? <line key={`${key}-${i}`} className={className} x1={primitive.a[0]} y1={primitive.a[1]} x2={primitive.b[0]} y2={primitive.b[1]} />
    : <text key={`${key}-${i}`} className={`${className} drawing-dimensions-text`} x={primitive.at[0]} y={primitive.at[1]} fontSize={primitive.size} textAnchor={primitive.anchor === "middle" ? "middle" : "start"}>{primitive.text}</text>));

  const shown = (point: DrawingPoint) => (view ? toViewFrame(view.projection, point) : point);
  const markSize = 7 / (pixelsPerMm || scale());
  const title = t("drawingDimensions.title");
  const viewName = (id: ViewId) => (id === "F" ? labels.front : id === "T" ? labels.top : labels.right);
  const hint = pending?.diameter !== undefined || pending?.b ? t("drawingDimensions.placeHint") : pending ? t("drawingDimensions.secondPointHint") : t("drawingDimensions.hint");

  return createPortal(
    <aside
      ref={movable.panelRef}
      className={`edge-modifier-panel drawing-dimensions-window ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      data-testid="drawing-dimensions-window"
    >
      <div className="edge-modifier-header movable" title={t("panel.moveHint")} {...movable.handleProps}>
        <div>
          <strong>{title}</strong>
          <span>{t("drawingDimensions.subtitle")}</span>
        </div>
        <div className="panel-header-actions">
          <GuideHelpLink section="drawingExport" />
          <button type="button" aria-label={t("drawingDimensions.close")} title={t("drawingDimensions.close")} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
      </div>
      <div className="drawing-dimensions-body">
        <div className="drawing-dimensions-main">
          <div className="drawing-dimensions-bar">
            <div className="vase-drawing-tabs drawing-dimensions-views" role="group" aria-label={t("drawingDimensions.view")}>
              {(["F", "T", "R"] as const).map((id) => {
                const count = fitting.filter((dimension) => dimension?.view === id).length;
                return (
                  <button key={id} type="button" aria-pressed={view?.id === id} data-view={id} onClick={() => { setViewId(id); setPending(null); setChosen(null); }}>
                    {viewName(id)}{count ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>
            <label className="drawing-dimensions-orientation">
              <span>{t("drawingDimensions.direction")}</span>
              <select value={orientation} data-testid="drawing-dimensions-direction" onChange={(event) => setOrientation(event.currentTarget.value as Orientation)}>
                {ORIENTATIONS.map((entry) => <option key={entry.value} value={entry.value}>{t(entry.label)}</option>)}
              </select>
            </label>
          </div>
          <p className="cylinder-wrap-hint drawing-dimensions-hint" aria-live="polite">{hint}</p>
          {source?.selection ? <p className="cylinder-wrap-hint drawing-dimensions-hint">{t("drawingDimensions.selectionHint")}</p> : null}
          <div className="drawing-dimensions-board">
            {loadError ? <p className="drawing-dimensions-message">{loadError}</p>
              : !view || !board || !target ? <p className="drawing-dimensions-message">{t("drawingDimensions.loading")}</p>
                : (
                  <svg
                    ref={svgRef}
                    viewBox={board.viewBox}
                    preserveAspectRatio="xMidYMid meet"
                    data-testid="drawing-dimensions-board"
                    onPointerMove={onPointerMove}
                    onPointerLeave={() => { setHover(null); setPointer(null); }}
                    onPointerDown={onPointerDown}
                    onContextMenu={(event) => { event.preventDefault(); setPending(null); }}
                  >
                    {drawnLines.map((line, i) => (
                      <line key={`l${i}`} className={line.hidden ? "drawing-dimensions-hidden" : "drawing-dimensions-edge"} x1={line.a[0]} y1={line.a[1]} x2={line.b[0]} y2={line.b[1]} />
                    ))}
                    {view.holes.map((hole, i) => (
                      <g key={`h${i}`} className="drawing-dimensions-centre">
                        <line x1={hole.center[0] - hole.diameter / 2 - 2} y1={hole.center[1]} x2={hole.center[0] + hole.diameter / 2 + 2} y2={hole.center[1]} />
                        <line x1={hole.center[0]} y1={hole.center[1] - hole.diameter / 2 - 2} x2={hole.center[0]} y2={hole.center[1] + hole.diameter / 2 + 2} />
                      </g>
                    ))}
                    {drawPrimitives(board.overallPrimitives, "drawing-dimensions-overall", "o")}
                    {board.own.map((entry) => (
                      <g key={`d${entry.index}`} className={entry.index === chosen ? "drawing-dimensions-own chosen" : "drawing-dimensions-own"}>
                        {drawPrimitives(entry.primitives, "drawing-dimensions-line", `d${entry.index}`)}
                      </g>
                    ))}
                    {target.points.map((point, i) => {
                      const [x, y] = shown(point);
                      return <rect key={`p${i}`} className="drawing-dimensions-snap" x={x - markSize / 2} y={y - markSize / 2} width={markSize} height={markSize} />;
                    })}
                    {hover?.kind === "point" ? (() => { const [x, y] = shown(hover.at); return <circle className="drawing-dimensions-hover" cx={x} cy={y} r={markSize * 1.2} />; })() : null}
                    {hover?.kind === "rim" ? (() => { const [x, y] = shown(hover.center); return <circle className="drawing-dimensions-hover" cx={x} cy={y} r={hover.diameter / 2} />; })() : null}
                    {hover?.kind === "edge" ? (() => { const a = shown(hover.a), b = shown(hover.b); return <line className="drawing-dimensions-hover" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />; })() : null}
                    {pending ? (() => { const [x, y] = shown(pending.a); return <circle className="drawing-dimensions-picked" cx={x} cy={y} r={markSize} />; })() : null}
                    {pending?.b ? (() => { const [x, y] = shown(pending.b); return <circle className="drawing-dimensions-picked" cx={x} cy={y} r={markSize} />; })() : null}
                    {pending && !pending.b && pending.diameter === undefined && pointer ? (() => { const a = shown(pending.a), b = shown(pointer); return <line className="drawing-dimensions-rubber" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />; })() : null}
                    {preview ? <g className="drawing-dimensions-own preview">{drawPrimitives(drawingDimensionPrimitives(view.projection, preview), "drawing-dimensions-line", "preview")}</g> : null}
                  </svg>
                )}
          </div>
        </div>
        <div className="drawing-dimensions-list" data-testid="drawing-dimensions-list">
          <strong>{t("drawingDimensions.listTitle", { count: dimensions.length })}</strong>
          {dimensions.length === 0 ? <p className="cylinder-wrap-hint">{t("drawingDimensions.empty")}</p> : null}
          <ol>
            {dimensions.map((dimension, index) => {
              const resolved = fitting[index];
              const value = resolved ? (dimension.kind === "diameter" ? "Ø " : "") + formatDimension(resolved.value) : null;
              return (
                <li key={index} className={`${index === chosen ? "chosen" : ""} ${views.length && !resolved ? "stale" : ""}`}>
                  <button type="button" className="drawing-dimensions-entry" onClick={() => { setViewId(dimension.view); setChosen(index); setPending(null); }}>
                    <span aria-hidden="true">{KIND_SIGN[dimension.kind]}</span>
                    <span>{viewName(dimension.view)}</span>
                    <span>{value ?? (views.length ? t("drawingDimensions.stale") : "…")}</span>
                  </button>
                  <button type="button" className="drawing-dimensions-remove" aria-label={t("drawingDimensions.remove")} title={t("drawingDimensions.remove")} onClick={() => remove(index)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ol>
          {staleCount ? (
            <button type="button" className="drawing-dimensions-action" onClick={() => { change(dimensions.filter((_, i) => fitting[i])); setChosen(null); }}>
              {t("drawingDimensions.removeStale", { count: staleCount })}
            </button>
          ) : null}
          {dimensions.length ? (
            <button type="button" className="drawing-dimensions-action" onClick={() => { change([]); setChosen(null); }}>
              {t("drawingDimensions.removeAll")}
            </button>
          ) : null}
          <p className="cylinder-wrap-hint">{t("drawingDimensions.keptHint")}</p>
        </div>
      </div>
    </aside>,
    editorWindowHome(),
  );
}
