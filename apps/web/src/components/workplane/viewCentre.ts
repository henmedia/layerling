import * as THREE from "three";
import { parsePanelPosition } from "@/lib/panelPosition";
import { VIEW_MODE_ATTRIBUTE } from "@/lib/viewMode";

/**
 * The 3D view centred on the part of it that is not covered. The properties panel lies over the right side of the
 * view; a perspective centred on the whole width then puts the model left of its centre, and its lines run off to a
 * vanishing point behind the panel, so the horizon looks tilted although the camera is not rolled. The lens is
 * shifted instead (three.js' view offset): the middle of the open area becomes the middle of the picture, without
 * moving the camera or changing the size things are drawn at. Picking, the pointer and the overlays go through the
 * camera's projection and follow on their own. The panel's room is kept while nothing is selected too, so selecting
 * never moves the picture (quadcom, on #2927); it glides only when the panel is minimized, dragged loose or docked
 * again. Setting "Centre the view on the open area" (on by default).
 */

/** Pixels the open area's middle lies left of the view's middle; kept on the camera so a resize or a switch of the projection keeps it. */
const INSET_KEY = "viewCentreRightInset";

/** The covered strip on the right, in CSS pixels, the camera's lens is shifted for. */
export function cameraRightInset(camera: THREE.Camera): number {
  const inset = camera.userData[INSET_KEY];
  return typeof inset === "number" && Number.isFinite(inset) && inset > 0 ? inset : 0;
}

/**
 * Shifts the camera's lens so the middle of the view's left part, `width - rightInset` wide, is the middle of the
 * picture. Nothing covered (or less than half a pixel) takes the shift away.
 */
export function applyViewCentre(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, width: number, height: number, rightInset: number) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const inset = Number.isFinite(rightInset) ? THREE.MathUtils.clamp(rightInset, 0, w * MAX_COVERED_SHARE) : 0;
  camera.userData[INSET_KEY] = inset;
  if (inset < 0.5) {
    if (camera.view?.enabled) camera.clearViewOffset();
    else camera.updateProjectionMatrix();
    return;
  }
  // The picture is the same size; only its window onto the frustum moves right by half the covered strip, so the
  // frustum's middle comes to lie in the middle of the open part.
  camera.setViewOffset(w, h, inset / 2, 0, w, h);
}

/**
 * How long after the last pointer is let go the lens still waits before it moves: a drag measures from the lens it
 * began with, and the second click of a double click has to find the body where the first one left it.
 */
export const LENS_HOLD_AFTER_POINTER_MS = 450;

/** Whether the lens may move now: no pointer is down and the last release is long enough ago. */
export function lensMayGlide(pointersDown: number, releasedAt: number, now: number): boolean {
  return pointersDown <= 0 && now - releasedAt >= LENS_HOLD_AFTER_POINTER_MS;
}

/**
 * Draws or frames something with the lens centred on the whole picture and puts the shift back: a saved picture or a
 * thumbnail has no panel over it, so its model belongs in its middle.
 */
export function withLensCentred<T>(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, width: number, height: number, work: () => T): T {
  const inset = cameraRightInset(camera);
  if (inset <= 0) return work();
  applyViewCentre(camera, width, height, 0);
  try {
    return work();
  } finally {
    applyViewCentre(camera, width, height, inset);
  }
}

/** At most this share of the view counts as covered, so a panel on a narrow window does not push the centre off the edge. */
export const MAX_COVERED_SHARE = 0.6;

/** The properties panel's width where the stylesheet docks it (globals.css, `.shape-inspector`). */
export const DOCKED_PANEL_WIDTH = 320;
/** Where a properties panel dragged loose keeps its spot; docked, there is none. */
export const INSPECTOR_POSITION_KEY = "layerling.editor.inspectorPosition";

type Box = { left: number; right: number; top: number; bottom: number };

/**
 * How much of the view's right side the panels cover: a panel counts when it reaches the view's right edge and
 * covers more than half its height (a minimized panel, a strip or a small window does not). The widest counts.
 */
export function coveredRightInset(view: Box, panels: Box[]): number {
  const width = view.right - view.left;
  const height = view.bottom - view.top;
  if (!(width > 0) || !(height > 0)) return 0;
  let inset = 0;
  for (const panel of panels) {
    if (panel.right < view.right - 2) continue;
    const covered = Math.min(view.bottom, panel.bottom) - Math.max(view.top, panel.top);
    if (covered <= height / 2) continue;
    inset = Math.max(inset, view.right - Math.max(view.left, panel.left));
  }
  return THREE.MathUtils.clamp(inset, 0, width * MAX_COVERED_SHARE);
}

/**
 * The width to keep free while no panel is there: what the docked panel will cover when something is selected.
 * Nothing while the panel was dragged loose, in the preview and the presentation (they have none), and in a view too
 * narrow to give it up (on a phone the panel lies over the whole view instead).
 */
export function reservedRightInset(view: Box): number {
  if (document.documentElement.hasAttribute(VIEW_MODE_ATTRIBUTE)) return 0;
  // The stylesheet's phone layout (`max-width: 640px`) begins at this width.
  if (view.right - view.left <= DOCKED_PANEL_WIDTH * 2) return 0;
  try {
    if (parsePanelPosition(window.localStorage.getItem(INSPECTOR_POSITION_KEY))) return 0;
  } catch {
    // Storage is not to be had: the panel is docked.
  }
  // Small or large controls and Simple Mode zoom the panel by `--toolbar-scale`.
  const scale = Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--toolbar-scale")) || 1;
  return coveredRightInset(view, [{ ...view, left: view.right - DOCKED_PANEL_WIDTH * scale }]);
}

/** The shift a frame later: it glides to the panel's new width in about a tenth of a second, as the panel's own changes take. */
export function glideInset(current: number, target: number, seconds: number): number {
  if (!(seconds > 0)) return current;
  const next = target + (current - target) * Math.exp(-seconds / 0.06);
  return Math.abs(next - target) < 0.5 ? target : next;
}

/**
 * Watches the panels that lie over the view inside `container` (elements with the class `shape-inspector` that are
 * not dragged loose or minimized) and calls `onChange` with the covered width whenever it may have changed: a panel
 * comes or goes, is minimized, dragged loose or resized, the view itself is resized, or the preview or presentation
 * starts or ends, or the size of the controls changes. With no panel there at all, it reports the room the panel will take. Returns the way to stop.
 */
export function watchViewCover(view: HTMLElement, container: HTMLElement, onChange: (inset: number) => void): () => void {
  if (typeof ResizeObserver === "undefined" || typeof MutationObserver === "undefined") return () => {};
  let watched: Element[] = [];
  let last = -1;
  const measure = () => {
    const all = Array.from(container.querySelectorAll(".shape-inspector"));
    const panels = all.filter((panel) => !panel.classList.contains("floating") && !panel.classList.contains("minimized"));
    const box = view.getBoundingClientRect();
    const inset = all.length === 0 ? reservedRightInset(box) : coveredRightInset(box, panels.map((panel) => panel.getBoundingClientRect()));
    if (Math.abs(inset - last) >= 0.5) {
      last = inset;
      onChange(inset);
    }
  };
  const sizes = new ResizeObserver(measure);
  const classes = new MutationObserver(measure);
  const rewatch = () => {
    const panels = Array.from(container.querySelectorAll(".shape-inspector"));
    watched.forEach((panel) => { if (!panels.includes(panel)) sizes.unobserve(panel); });
    panels.forEach((panel) => { if (!watched.includes(panel)) sizes.observe(panel); });
    watched = panels;
    classes.disconnect();
    panels.forEach((panel) => classes.observe(panel, { attributes: true, attributeFilter: ["class"] }));
    measure();
  };
  const children = new MutationObserver(rewatch);
  children.observe(container, { childList: true });
  const modes = new MutationObserver(measure);
  modes.observe(document.documentElement, { attributes: true, attributeFilter: [VIEW_MODE_ATTRIBUTE, "data-toolbar-size", "data-simple-mode", "data-simple-mode-enlarge"] });
  sizes.observe(view);
  rewatch();
  return () => {
    children.disconnect();
    modes.disconnect();
    classes.disconnect();
    sizes.disconnect();
  };
}
