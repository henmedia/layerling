import { normalizeHexColor } from "@/lib/coloredImport";
import { groupedShape } from "@/lib/editorBooleans";
import { boundsForShapes, meshAabb } from "@/lib/editorMeshCore";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { GRIDFINITY_LABEL_TEXT_HEIGHT, GRIDFINITY_SWAP_LABEL_THICKNESS, MAX_GRIDFINITY_LABEL_TEXT_LENGTH, MIN_GRIDFINITY_LABEL_HEIGHT_UNITS, type GridfinityLabelTextPlace, gridfinityLabelOutsideSlot, gridfinityLabelOutsideStates, gridfinityLabelText, gridfinityLabelTextPlaces, gridfinityPlan, gridfinitySwapLabelPlaces, gridfinitySwapLabelProfile, gridfinitySwapLabels } from "@/lib/gridfinityGeometry";
import { gridfinityLabelFont, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { carryShapePivot } from "@/lib/rotationPivot";
import { bodyLocked } from "@/lib/shapeLock";
import { contrastingPatternColor } from "@/lib/surfaceTextureShape";
import { canonicalizeShape, shapeDepth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Swappable labels for Gridfinity bins (Discussion #2509): the labels as shapes, made apart from gridfinityGeometry.ts as
 * they need the editor's bundles and the letters' fonts, which that file does not reach.
 */

/**
 * The colour of a bin's label letters: the one set for them, else one that shows against the plate. Where every shelf's
 * letters went to labels that may be the bin's own colour; where some shelves keep theirs, the bin's own counts as none,
 * as it does for those shelves (gridfinityLabelColor).
 */
export function gridfinitySwapLabelLetterColor(bin: WorkplaneShape) {
  const set = gridfinityLabelTextPlaces({ ...bin, depth: shapeDepth(bin) }).length ? gridfinityLabelColor(bin) : normalizeHexColor(bin.gridfinityLabelColor);
  return set ?? contrastingPatternColor(bin.color);
}

/** The key of a label plate's size, the same for every plate of that size. */
function plateSize({ length, width }: { length: number; width: number }) {
  return `${length}x${width}`;
}

/** The size of each of a bin's label plates, in the order of its slots: what gridfinitySwapLabelPlates builds them from. */
export function gridfinitySwapLabelPlateSizes(bin: WorkplaneShape) {
  return gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) }).map(plateSize);
}

/** The plate of each of a bin's labels, in the order of its slots, built from its bevelled section on the worker as the clips are, once for each size. */
export function gridfinitySwapLabelPlates(bin: WorkplaneShape) {
  const builds = new Map<string, Promise<WorkplaneShape>>();
  return Promise.all(gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) }).map((label) => {
    const { length, width } = label;
    const key = plateSize(label);
    let plate = builds.get(key);
    if (!plate) builds.set(key, (plate = cadShapeFromSketchProfile(gridfinitySwapLabelProfile(length), width, null)));
    return plate;
  }));
}

/**
 * A bin's swappable labels, laid out in front of its box on its level: each a plate in the bin's colour, built from its
 * bevelled section (`plates` from gridfinitySwapLabelPlates) and laid flat as the clips are, with its shelf's text on it
 * as a bundle of the plate and the letters (gridfinitySwapLabelLetterColor), so a multicolour print takes them as two
 * parts. Each is marked as the bin's and its slot's, so laying them out again replaces them (gridfinitySceneWithLabels)
 * and they follow their shelf.
 */
export function gridfinitySwapLabelShapes(bin: WorkplaneShape, box: { minX: number; maxZ: number; minY: number }, plates: WorkplaneShape[], name: string, newId: () => string): WorkplaneShape[] {
  const labels = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) });
  const places = gridfinitySwapLabelPlaces(box, labels);
  const look = letterStyle(bin);
  return labels.map((label, k) => labelShape(bin, look, label, plates[k], { ...places[k], y: box.minY }, name, newId));
}

/** The font and colour of a bin's label letters, worked out once for all its labels. */
function letterStyle(bin: WorkplaneShape) {
  return { font: gridfinityLabelFont(bin), color: gridfinitySwapLabelLetterColor(bin) };
}

/**
 * One of a bin's labels as laid out where `at` says, with `ownText` on it in place of its shelf's text when given (the
 * label's Text field): the label is then marked as having a text of its own, which it keeps when its shelf changes.
 */
function labelShape(bin: WorkplaneShape, look: ReturnType<typeof letterStyle>, label: ReturnType<typeof gridfinitySwapLabels>[number], built: WorkplaneShape, at: { x: number; z: number; y: number }, name: string, newId: () => string, ownText?: string) {
  const { x, z } = at;
  const text = ownText ?? label.text;
  // The body turns about its middle: its underside is on the level with its middle half its thickness over it.
  const plate = canonicalizeShape({ ...built, id: newId(), name, color: bin.color, hole: false, rotationX: 90, x, z, elevation: at.y + shapeDepth(built) / 2 - built.height / 2 });
  const marks = { gridfinityLabelOf: bin.id, gridfinityLabelShelf: slotName(label), ...(ownText === undefined ? {} : { gridfinityLabelOwnText: ownText }) };
  const letters = gridfinitySwapLabelLetterBox(bin, { ...label, text });
  const bundle = letters && groupedShape([plate, canonicalizeShape({ id: newId(), name: text, kind: "text", color: look.color, x, z, elevation: at.y + GRIDFINITY_SWAP_LABEL_THICKNESS, size: Math.max(letters.width, letters.depth), width: letters.width, depth: letters.depth, height: GRIDFINITY_LABEL_TEXT_HEIGHT, rotation: 0, text, font: look.font, textKerning: true })]);
  return bundle ? canonicalizeShape({ ...bundle, id: newId(), name, groupOperation: "bundle", ...marks }) : { ...plate, ...marks };
}

/**
 * Where Add labels lays a bin's labels out (gridfinitySwapLabelShapes): in front of its box on its level, and in front of
 * the labels it leaves for their own text too, so the new ones do not land on them.
 */
export function gridfinityLabelLayout(shapes: readonly WorkplaneShape[], bin: WorkplaneShape) {
  const box = boundsForShapes([bin]);
  const kept = shapes.filter((shape) => shape.gridfinityLabelOf === bin.id && shape.gridfinityLabelOwnText !== undefined);
  return kept.length ? { ...box, maxZ: Math.max(box.maxZ, boundsForShapes(kept).maxZ) } : box;
}

/** Whether a bin's slots went because it is now a bin under the 3 height units its label shelves need. */
export function gridfinityLabelsTooLow(was: WorkplaneShape, bin: WorkplaneShape) {
  const now = gridfinityPlan({ ...bin, depth: shapeDepth(bin) });
  return now.type === "bin" && now.count.y < MIN_GRIDFINITY_LABEL_HEIGHT_UNITS && gridfinitySwapLabels({ ...was, depth: shapeDepth(was) }).length > 0;
}

/**
 * Whether a wall label of a bin or tray went because its wall is now too low for it (Discussion #2509): it was built
 * before and is not, the bin or tray made lower or the label wider.
 */
export function gridfinityWallLabelsTooLow(was: WorkplaneShape, bin: WorkplaneShape) {
  const before = gridfinityLabelOutsideStates({ ...was, depth: shapeDepth(was) });
  const now = gridfinityLabelOutsideStates({ ...bin, depth: shapeDepth(bin) });
  return (["back", "front", "left", "right"] as const).some((wall) => before[wall] === "built" && now[wall] === "low");
}

/** The name a label records for its slot: a wall, a compartment as "column,row", or a wall's outside as "outside front". */
function slotName({ shelf }: { shelf: GridfinityLabelTextPlace["shelf"] }) {
  if (typeof shelf === "string") return shelf;
  return gridfinityLabelOutsideSlot(shelf) ? `outside ${shelf.outside}` : `${shelf.column},${shelf.row}`;
}

/** How a bin's labels look beside their slots: the letters' font, size and colour, and the bin's colour. */
function labelLook(bin: WorkplaneShape) {
  return JSON.stringify([gridfinityLabelFont(bin), bin.gridfinityLabelTextSize, gridfinitySwapLabelLetterColor(bin), bin.color]);
}

/**
 * Each slot by the name its label records, with its label's size and its shelf's text, as JSON, in the slots' order;
 * without the text for `untexted`, as a label with a text of its own follows its slot.
 */
function labelSlots(labels: ReturnType<typeof gridfinitySwapLabels>, untexted = false) {
  return new Map(labels.map((label) => [slotName(label), JSON.stringify(untexted ? { ...label, text: undefined } : label)]));
}

/**
 * The bins whose laid-out labels no longer fit what they would be made as now, against the design as the step before
 * left it (`before`, by id): a bin changed so its slots, texts or colours changed, while its labels stayed as they were,
 * so the change is the bin's and not one to the labels (Add labels lays them out itself). A bin only moved or turned is
 * left out before its slots are worked out.
 */
export function gridfinityLabelsToFollow(before: ReadonlyMap<string, WorkplaneShape>, shapes: readonly WorkplaneShape[]): Array<{ was: WorkplaneShape; bin: WorkplaneShape }> {
  const labelsOf = new Map<string, WorkplaneShape[]>();
  for (const shape of shapes) {
    if (!shape.gridfinityLabelOf) continue;
    const labels = labelsOf.get(shape.gridfinityLabelOf);
    if (labels) labels.push(shape);
    else labelsOf.set(shape.gridfinityLabelOf, [shape]);
  }
  return shapes.flatMap((bin) => {
    const was = before.get(bin.id);
    const labels = labelsOf.get(bin.id);
    if (!was || was === bin || !labels || bin.kind !== "gridfinity" || workplaneShapesEqual({ ...was, x: bin.x, z: bin.z, elevation: bin.elevation, rotation: bin.rotation }, bin)) return [];
    const kept = labels.every((label) => {
      const old = before.get(label.id);
      return old !== undefined && workplaneShapesEqual(old, label);
    });
    const made = (of: WorkplaneShape) => labelLook(of) + JSON.stringify(gridfinitySwapLabels({ ...of, depth: shapeDepth(of) }));
    return kept && made(was) !== made(bin) ? [{ was, bin }] : [];
  });
}

/**
 * Whether a label is still as Add labels laid it out: a lone plate, or a bundle of a plate and its letters. A label with
 * parts added is left to the user: it neither follows its slot nor takes a text of its own.
 */
function asLaidOut(label: WorkplaneShape) {
  return !label.groupedShapes?.length || (label.groupOperation === "bundle" && label.groupedShapes.length === 2 && label.groupedShapes[1].kind === "text");
}

/**
 * `made`, a label made at the origin, put where `old` lies: turned about the vertical as it is, standing on the same level,
 * with its id, name and marks. A bundle stands where its fields say; a lone plate is turned on its side, so its foot is its
 * mesh's lowest point.
 */
function inPlaceOf(old: WorkplaneShape, made: WorkplaneShape) {
  const foot = (label: WorkplaneShape) => (label.groupedShapes?.length ? label.elevation ?? 0 : meshAabb(label).minY);
  const turned = { ...made, rotation: old.rotation, mirrorX: old.mirrorX, mirrorY: old.mirrorY, mirrorZ: old.mirrorZ };
  // The own text is the made label's: carried over, an emptied field would keep the text it had.
  return {
    ...carryShapePivot(old, carryPreservedShapeMetadata(old, {
      ...turned,
      id: old.id,
      name: old.name,
      locked: old.locked,
      hidden: old.hidden,
      x: old.x,
      z: old.z,
      elevation: (made.elevation ?? 0) + foot(old) - foot(turned),
    })),
    gridfinityLabelOwnText: made.gridfinityLabelOwnText,
  };
}

/**
 * The slot of `bin` a label was laid out for, with its shelf's text and its size, and the text the label shows: its own,
 * else its shelf's. Undefined for a label of another bin, one whose slot the bin no longer has, and one with parts added.
 */
export function gridfinityLabelSlot(label: WorkplaneShape, bin: WorkplaneShape) {
  if (bin.kind !== "gridfinity" || label.gridfinityLabelOf !== bin.id || !label.gridfinityLabelShelf || !asLaidOut(label)) return undefined;
  const slot = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) }).find((each) => slotName(each) === label.gridfinityLabelShelf);
  return slot && { ...slot, text: label.gridfinityLabelOwnText ?? slot.text };
}

/**
 * A label of `bin` made again where it lies with `text` on it, from its Text field (Discussion #2509): the text, trimmed
 * and cut to a shelf text's 24 characters, becomes the label's own, kept when its shelf changes; an empty one, or the
 * shelf's own text, gives it its shelf's text again. Letters too small to print are left out as on the shelf (#1308),
 * the text kept. A text that comes back to the one `start` had, the label as the typing found it, gives `start` back,
 * so nothing has changed. Null when the bin no longer has the label's slot, or the label has parts added.
 */
export function gridfinityLabelWithText(label: WorkplaneShape, bin: WorkplaneShape, plates: WorkplaneShape[], text: string, newId: () => string, start = label) {
  if (bin.kind !== "gridfinity") return null;
  const labels = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) });
  const k = labels.findIndex((each) => slotName(each) === label.gridfinityLabelShelf);
  if (k < 0 || !asLaidOut(label)) return null;
  const typed = gridfinityLabelText(gridfinityLabelText(text).slice(0, MAX_GRIDFINITY_LABEL_TEXT_LENGTH));
  const own = typed && typed !== labels[k].text ? typed : undefined;
  if (own === start.gridfinityLabelOwnText || typed === start.gridfinityLabelOwnText) return start;
  return own === label.gridfinityLabelOwnText ? label : inPlaceOf(label, labelShape(bin, letterStyle(bin), labels[k], plates[k], { x: 0, z: 0, y: 0 }, label.name, newId, own));
}

/**
 * The scene with a bin's labels made again where its slots changed since `was` (`plates` from gridfinitySwapLabelPlates):
 * every label of a slot, copies too, where it lies, turned about the vertical as it is, with its id, name, marks and own
 * text; labels laid out before the slots were recorded stand for `was`'s slots in the order they were laid out, and learn
 * their slot. A label whose slot and look did not change, a label with a text of its own when only its shelf's text
 * changed, one whose slot is gone, a slot without one, a locked label and one with parts added are left as they are:
 * laying the labels out again sees to them. `locked` says a locked label was left on a slot that changed, `blank` how
 * many labels were made again without their text; with nothing changed the scene is the one given.
 */
export function gridfinitySceneWithLabelsFollowed(shapes: WorkplaneShape[], was: WorkplaneShape, bin: WorkplaneShape, plates: WorkplaneShape[], name: string, newId: () => string) {
  const laidOut = shapes.filter((shape) => shape.gridfinityLabelOf === bin.id);
  const byShelf = new Map<string, WorkplaneShape[]>();
  for (const label of laidOut) {
    if (!label.gridfinityLabelShelf) continue;
    const same = byShelf.get(label.gridfinityLabelShelf);
    if (same) same.push(label);
    else byShelf.set(label.gridfinityLabelShelf, [label]);
  }
  const labels = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) });
  const wasLabels = gridfinitySwapLabels({ ...was, depth: shapeDepth(was) });
  const before = labelSlots(wasLabels);
  const now = labelSlots(labels);
  const beforeUntexted = labelSlots(wasLabels, true);
  const nowUntexted = labelSlots(labels, true);
  const look = letterStyle(bin);
  const sameLook = labelLook(was) === labelLook(bin);
  const order = [...before.keys()];
  const slots = [...now.keys()];
  const made = new Map<string, WorkplaneShape>();
  let locked = false;
  let blank = 0;
  slots.forEach((shelf, k) => {
    const at = order.indexOf(shelf);
    const same = byShelf.size ? byShelf.get(shelf) ?? [] : laidOut.length === order.length && at >= 0 ? [laidOut[at]] : [];
    for (const old of same) {
      if (!asLaidOut(old)) continue;
      const own = old.gridfinityLabelOwnText;
      const unchanged = sameLook && (own === undefined ? before.get(shelf) === now.get(shelf) : beforeUntexted.get(shelf) === nowUntexted.get(shelf));
      if (unchanged || bodyLocked(old)) {
        locked ||= !unchanged;
        // An older label left as it is learns its slot all the same, so it still follows once another has learnt its own.
        if (!byShelf.size) made.set(old.id, { ...old, gridfinityLabelShelf: shelf });
        continue;
      }
      const label = labelShape(bin, look, labels[k], plates[k], { x: 0, z: 0, y: 0 }, name, newId, own);
      if ((own ?? labels[k].text) && !label.groupedShapes?.length) blank += 1;
      made.set(old.id, inPlaceOf(old, label));
    }
  });
  return { shapes: made.size ? shapes.map((shape) => made.get(shape.id) ?? shape) : shapes, locked, blank };
}
