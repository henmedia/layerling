/**
 * The field in the panel on the right that belongs to the handle or measure in the view (Discussion #2219): while a
 * handle is hovered or dragged, or its number beside the body is being typed, that field gets a frame, so a beginner
 * sees which value they are changing. Nothing is focused there: the keys stay with the view and its number.
 *
 * The frame is a style rule for the fields' ids, not a class on the fields, so it survives the panel drawing itself
 * anew while a handle is dragged.
 */

import { PLAIN_SIZE_FIELDS, type FrameSizeFields } from "@/lib/frameDirections";

/** The panel's fields: a size by the direction of the scene it runs in (length is along Y), the others by their ids in ShapeInspector. */
export type LinkedFieldId = "length" | "width" | "height" | "positionX" | "positionY" | "positionZ" | "rotateX" | "rotateY" | "rotateZ" | DotFieldId;

/** The fields of the dots on a body: its slope, its narrowing, its corner radii and the rounding of its top edges. */
type DotFieldId = "slopeEnd" | "narrowEnd" | "cornerFillet" | "cornerFillet-backLeft" | "cornerFillet-backRight" | "cornerFillet-frontRight" | "cornerFillet-frontLeft" | "topBottomFillet" | "topFillet" | "shapedTop" | "shapedBottom" | `bentTubeSegmentLength:${number}` | "channelBranchLength";

/** By the dot's key. The top's rounding is a row of its own once the bottom has another: only one of the two is there. */
const DOT_FIELDS: Readonly<Record<string, readonly DotFieldId[]>> = {
  "slope-end": ["slopeEnd"],
  "narrow-end": ["narrowEnd"],
  "corner-radius": ["cornerFillet"],
  "corner-radius-0": ["cornerFillet-backLeft"],
  "corner-radius-1": ["cornerFillet-backRight"],
  "corner-radius-2": ["cornerFillet-frontRight"],
  "corner-radius-3": ["cornerFillet-frontLeft"],
  "end-radius": ["topBottomFillet", "topFillet"],
  "bulge-top": ["shapedTop"],
  "bulge-bottom": ["shapedBottom"],
  "tube-branch": ["channelBranchLength"],
};

/** The user's axis in a handle's class (axis-x, axis-y, axis-z), if it has one. */
function userAxisOf(className: string): "x" | "y" | "z" | null {
  const match = /(?:^|\s)axis-([xyz])(?:\s|$)/.exec(className);
  return match ? (match[1] as "x" | "y" | "z") : null;
}

/** The length a bent tube's open end pulls: that of its own segment, which the panel shows only while that one is chosen. */
function tubeSegmentField(className: string): LinkedFieldId[] | null {
  const match = /(?:^|\s)tube-segment-(\d+)(?:\s|$)/.exec(className);
  return match ? [`bentTubeSegmentLength:${Number(match[1])}`] : null;
}

/**
 * The fields a handle changes: a corner both sizes on the plate, an edge one of them, the top the height, the lift
 * arrow the height above the plate, a turn arrow its turn, an X or Y arrow its position, a dot the value it
 * sets. A size handle is known by its key, which names the side of the body's own
 * box it stands on; its colour says the direction in the scene. `sizes` leads from the box to the fields.
 */
export function linkedFieldsForHandle(kind: string, key: string, className: string, sizes: FrameSizeFields = PLAIN_SIZE_FIELDS): LinkedFieldId[] {
  const axis = userAxisOf(className);
  if (kind === "scale") {
    if (className.split(/\s+/).includes("corner")) return [sizes.depth, sizes.width];
    return key === "left-mid" || key === "right-mid" ? [sizes.width] : key === "near-mid" || key === "far-mid" ? [sizes.depth] : [];
  }
  if (kind === "height") return tubeSegmentField(className) ?? (DOT_FIELDS[key] ? [...DOT_FIELDS[key]] : axis === "z" ? [sizes.height] : []);
  if (kind === "lift") return ["positionZ"];
  if (kind === "rotate") return linkedFieldsForRotateHandle(key, className);
  if (kind === "slide") return axis === "x" ? ["positionX"] : axis === "y" ? ["positionY"] : [];
  return [];
}

/** A turn arrow's field, from its class or, without one, its key (as the view names them). */
export function linkedFieldsForRotateHandle(key: string, className = ""): LinkedFieldId[] {
  const axis = userAxisOf(className) ?? (key === "rotate-left" ? "x" : key === "rotate-right" ? "y" : key === "rotate-bottom" ? "z" : null);
  return axis === "x" ? ["rotateX"] : axis === "y" ? ["rotateY"] : axis === "z" ? ["rotateZ"] : [];
}

/** The field of a measure beside the body: its size, or the height above the plate. */
export function linkedFieldsForMeasure(axis: "width" | "depth" | "height" | "elevation", sizes: FrameSizeFields = PLAIN_SIZE_FIELDS): LinkedFieldId[] {
  return axis === "elevation" ? ["positionZ"] : [sizes[axis]];
}

type Layer = "hover" | "drag" | "edit";
const layers: Record<Layer, LinkedFieldId[]> = { hover: [], drag: [], edit: [] };
const STYLE_ID = "linked-inspector-fields";

/** The fields framed now: what is typed beats what is dragged, which beats what is only hovered. */
export function linkedFieldsShown(): LinkedFieldId[] {
  return layers.edit.length ? layers.edit : layers.drag.length ? layers.drag : layers.hover;
}

/** The card a field sits in: its header is framed instead while the card is folded up. */
export function linkedCardOf(id: LinkedFieldId): "properties" | "position" | "rotation" | "slope" | "narrow" {
  if (id === "slopeEnd") return "slope";
  if (id === "narrowEnd") return "narrow";
  return id.startsWith("position") ? "position" : id.startsWith("rotate") ? "rotation" : "properties";
}

/**
 * Where a field is in the panel. A size is found by the direction of the scene it runs in now, which the panel writes
 * on the row (Discussion #2245): a cylinder's Diameter runs along both sides of the plate, and on a body laid on its
 * side the field called Height there is another of its own measures than the one it was standing.
 */
export function linkedFieldSelectors(id: LinkedFieldId): string[] {
  const [field, segment] = id.split(":");
  if (segment !== undefined) return [`.range-property[data-property="${field}"][data-target="segment ${segment}"]`];
  return [id === "length" || id === "width" || id === "height" ? `.range-property[data-runs~="${id}"]` : `.range-property[data-property="${id}"]`];
}

/** The first of these fields that is in the panel now. */
function linkedFieldElement(ids: readonly LinkedFieldId[]): HTMLElement | null {
  for (const id of ids) {
    for (const selector of linkedFieldSelectors(id)) {
      const field = document.querySelector<HTMLElement>(selector);
      if (field) return field;
    }
  }
  return null;
}

/** The style rule that frames the fields, or the header of a folded card that holds one. */
export function linkedFieldsRule(ids: readonly LinkedFieldId[]): string {
  if (!ids.length) return "";
  const cards = [...new Set(ids.map(linkedCardOf))];
  const selectors = [
    ...new Set(ids.flatMap(linkedFieldSelectors)),
    ...cards.map((card) => `.property-card.collapsed > .property-card-header[data-linked-card="${card}"]`),
  ];
  return `${selectors.join(",\n")} { outline: 2px solid var(--linked-field-colour, #d56100); outline-offset: 4px; border-radius: 6px; }`;
}

function apply(scroll: boolean) {
  if (typeof document === "undefined") return;
  const ids = linkedFieldsShown();
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  const rule = linkedFieldsRule(ids);
  if (style.textContent !== rule) style.textContent = rule;
  if (!scroll || !ids.length) return;
  // Only when a handle is taken or a number opened, not while the pointer only passes over: the panel stays put then.
  const field = linkedFieldElement(ids)
    ?? document.querySelector<HTMLElement>(`.property-card.collapsed > .property-card-header[data-linked-card="${linkedCardOf(ids[0])}"]`);
  field?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Sets one layer's fields; scroll brings the first into view in the panel if it is out of sight. */
export function setLinkedFields(layer: Layer, ids: readonly LinkedFieldId[], scroll = false) {
  const before = linkedFieldsShown().join(" ");
  layers[layer] = [...ids];
  const changed = linkedFieldsShown().join(" ") !== before;
  if (changed || scroll) apply(scroll && ids.length > 0);
}

/** How far the pointer may travel, and how long it may stay down, for a press on a handle to count as a click. */
export const HANDLE_CLICK_MAX_PX = 4;
export const HANDLE_CLICK_MAX_MS = 500;

/**
 * Whether a press on a handle was a click and not a drag (Discussion #2231): it ended within a few pixels of where it
 * started and soon enough.
 */
export function isHandleClick(down: { x: number; y: number; time: number }, up: { x: number; y: number; time: number }): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) <= HANDLE_CLICK_MAX_PX && up.time - down.time <= HANDLE_CLICK_MAX_MS;
}

/**
 * Puts the cursor into the first of these fields on the right, its number selected (Discussion #2231): a click on a
 * handle hands the keys to that field, so the arrow keys (with Shift, Ctrl or Alt for other steps) change that value. Esc
 * or a click in the view gives them back to the shape. A field of a folded card is not there: nothing happens then.
 */
export function focusLinkedField(ids: readonly LinkedFieldId[]): boolean {
  if (typeof document === "undefined" || !ids.length) return false;
  const input = linkedFieldElement(ids)?.querySelector<HTMLInputElement>(".range-value-control input");
  if (!input || input.disabled) return false;
  input.scrollIntoView({ block: "nearest", inline: "nearest" });
  input.focus({ preventScroll: true });
  return document.activeElement === input;
}
