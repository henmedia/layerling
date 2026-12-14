import { normalizeHexColor } from "@/lib/coloredImport";
import { groupedShape } from "@/lib/editorBooleans";
import { meshAabb } from "@/lib/editorMeshCore";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { GRIDFINITY_LABEL_TEXT_HEIGHT, GRIDFINITY_SWAP_LABEL_THICKNESS, MIN_GRIDFINITY_LABEL_HEIGHT_UNITS, type GridfinityLabelTextPlace, gridfinityLabelTextPlaces, gridfinityPlan, gridfinitySwapLabelPlaces, gridfinitySwapLabelProfile, gridfinitySwapLabels } from "@/lib/gridfinityGeometry";
import { gridfinityLabelFont, gridfinitySwapLabelLetterBox } from "@/lib/gridfinityLabelText";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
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

/** The plate of each of a bin's labels, in the order of its slots, built from its bevelled section on the worker as the clips are, once for each size. */
export function gridfinitySwapLabelPlates(bin: WorkplaneShape) {
  const builds = new Map<string, Promise<WorkplaneShape>>();
  return Promise.all(gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) }).map(({ length, width }) => {
    const key = `${length}x${width}`;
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
  const [font, color] = [gridfinityLabelFont(bin), gridfinitySwapLabelLetterColor(bin)];
  return labels.map((label, k) => {
    const { x, z } = places[k];
    const built = plates[k];
    // The body turns about its middle: its underside is on the level with its middle half its thickness over it.
    const plate = canonicalizeShape({ ...built, id: newId(), name, color: bin.color, hole: false, rotationX: 90, x, z, elevation: box.minY + shapeDepth(built) / 2 - built.height / 2 });
    const marks = { gridfinityLabelOf: bin.id, gridfinityLabelShelf: slotName(label) };
    const letters = gridfinitySwapLabelLetterBox(bin, label);
    const bundle = letters && groupedShape([plate, canonicalizeShape({ id: newId(), name: label.text, kind: "text", color, x, z, elevation: box.minY + GRIDFINITY_SWAP_LABEL_THICKNESS, size: Math.max(letters.width, letters.depth), width: letters.width, depth: letters.depth, height: GRIDFINITY_LABEL_TEXT_HEIGHT, rotation: 0, text: label.text, font, textKerning: true })]);
    return bundle ? canonicalizeShape({ ...bundle, id: newId(), name, groupOperation: "bundle", ...marks }) : { ...plate, ...marks };
  });
}

/** Whether a bin's slots went because it is now a bin under the 3 height units its label shelves need. */
export function gridfinityLabelsTooLow(was: WorkplaneShape, bin: WorkplaneShape) {
  const now = gridfinityPlan({ ...bin, depth: shapeDepth(bin) });
  return now.type === "bin" && now.count.y < MIN_GRIDFINITY_LABEL_HEIGHT_UNITS && gridfinitySwapLabels({ ...was, depth: shapeDepth(was) }).length > 0;
}

/** The name a label records for its slot: a wall, or a compartment as "column,row". */
function slotName({ shelf }: { shelf: GridfinityLabelTextPlace["shelf"] }) {
  return typeof shelf === "string" ? shelf : `${shelf.column},${shelf.row}`;
}

/** How a bin's labels look beside their slots: the letters' font, size and colour, and the bin's colour. */
function labelLook(bin: WorkplaneShape) {
  return JSON.stringify([gridfinityLabelFont(bin), bin.gridfinityLabelTextSize, gridfinitySwapLabelLetterColor(bin), bin.color]);
}

/** Each slot by the name its label records, with its label's size and text, as JSON, in the slots' order. */
function labelSlots(labels: ReturnType<typeof gridfinitySwapLabels>) {
  return new Map(labels.map((label) => [slotName(label), JSON.stringify(label)]));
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
 * The scene with a bin's labels made again where its slots changed since `was` (`plates` from gridfinitySwapLabelPlates):
 * each where the one for the same slot lies, turned about the vertical as it is, with its id, name and marks; labels laid
 * out before the slots were recorded stand for `was`'s slots in the order they were laid out, and learn their slot. A
 * label whose slot and look did not change, whose slot is gone, a slot without one, a locked label and one with parts
 * added are left as they are: laying the labels out again sees to them. `locked` says a locked label was left on a slot
 * that changed, `blank` how many labels were made again without their text; with nothing changed the scene is the one given.
 */
export function gridfinitySceneWithLabelsFollowed(shapes: WorkplaneShape[], was: WorkplaneShape, bin: WorkplaneShape, plates: WorkplaneShape[], name: string, newId: () => string) {
  const laidOut = shapes.filter((shape) => shape.gridfinityLabelOf === bin.id);
  const byShelf = new Map(laidOut.flatMap((label) => (label.gridfinityLabelShelf ? [[label.gridfinityLabelShelf, label] as const] : [])));
  const labels = gridfinitySwapLabels({ ...bin, depth: shapeDepth(bin) });
  const before = labelSlots(gridfinitySwapLabels({ ...was, depth: shapeDepth(was) }));
  const now = labelSlots(labels);
  const sameLook = labelLook(was) === labelLook(bin);
  const order = [...before.keys()];
  const slots = [...now.keys()];
  const asLaidOut = (label: WorkplaneShape) => !label.groupedShapes?.length || (label.groupOperation === "bundle" && label.groupedShapes.length === 2 && label.groupedShapes[1].kind === "text");
  // A bundle stands where its fields say; a lone plate is turned on its side, so its foot is its mesh's lowest point.
  const foot = (label: WorkplaneShape) => (label.groupedShapes?.length ? label.elevation ?? 0 : meshAabb(label).minY);
  const made = new Map<string, WorkplaneShape>();
  let locked = false;
  let blank = 0;
  gridfinitySwapLabelShapes(bin, { minX: 0, maxZ: 0, minY: 0 }, plates, name, newId).forEach((label, k) => {
    const shelf = slots[k];
    const old = byShelf.size ? byShelf.get(shelf) : laidOut.length === order.length ? laidOut[order.indexOf(shelf)] : undefined;
    if (!old || !asLaidOut(old)) return;
    const unchanged = sameLook && before.get(shelf) === now.get(shelf);
    if (unchanged || bodyLocked(old)) {
      locked ||= !unchanged;
      // An older label left as it is learns its slot all the same, so it still follows once another has learnt its own.
      if (!byShelf.size) made.set(old.id, { ...old, gridfinityLabelShelf: shelf });
      return;
    }
    if (labels[k].text && !label.groupedShapes?.length) blank += 1;
    const turned = { ...label, rotation: old.rotation };
    made.set(old.id, carryPreservedShapeMetadata(old, { ...turned, id: old.id, name: old.name, x: old.x, z: old.z, elevation: (label.elevation ?? 0) + foot(old) - foot(turned) }));
  });
  return { shapes: made.size ? shapes.map((shape) => made.get(shape.id) ?? shape) : shapes, locked, blank };
}
