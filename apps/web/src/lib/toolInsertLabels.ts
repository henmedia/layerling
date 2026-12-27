import { textLetterSizePatch } from "@/lib/nameTag";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadGlyphsForText, loadTextFonts, textFontsLoaded } from "@/lib/textFonts";
import { textGlyphShapes } from "@/lib/textGeometry";
import {
  boxOfRings,
  MAX_TOOL_INSERT_LABEL_LENGTH,
  MAX_TOOL_INSERT_LABELS,
  MAX_TOOL_INSERT_SIZE,
  normalizeToolInsertSettings,
  pocketContains,
  pocketRingPoints,
  toolInsertLabelText,
  toolInsertPlan,
  type PocketBox,
  type PocketOutline,
  type PocketRing,
  type ToolInsertLabel,
  type ToolInsertPlan,
  type ToolInsertSettings,
} from "@/lib/toolInsert";
import type { TracePoint } from "@/lib/pictureTrace";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The labels of a tool insert's pockets (Discussion #3084). Each is a Text shape, set as a hole into the tray's top, as
 * one would do it by hand: the window's preview draws the very outlines that are cut, and opened, the group has every
 * label as a text of its own. A label stands in front of its pocket, on its middle; turned, it reads from the front to
 * the back at the pocket's right, for a long tool lying upright. The tray grows to take the labels as it does for the
 * pockets.
 */

/** The labels' typeface: it has the letters of every language layerling speaks. */
const LABEL_FONT = "Multilanguage";
/** The room between a pocket's edge, its bevel included, and its label, in mm. */
export const TOOL_INSERT_LABEL_GAP = 1.5;

/** A label as it is engraved: its text shape lying at the origin, where its middle goes in the picture, and the room it takes there. */
export type ToolInsertLabelPlace = {
  label: ToolInsertLabel;
  /** Its pocket, as its place among the outline's rings. */
  pocket: number;
  shape: WorkplaneShape;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** The label runs into a pocket, a grip recess or another label, and would lose a part of its letters there. */
  clash: boolean;
};

export type ToolInsertLayout = { labels: ToolInsertLabelPlace[]; plan: ToolInsertPlan };

/** Waits for the letters the labels need; without it a label is measured with "?" for a character still to come. */
export async function loadToolInsertLabelFonts(labels: readonly ToolInsertLabel[]) {
  if (!labels.length) return;
  await loadTextFonts();
  await loadGlyphsForText(labels.map((label) => label.text).join(" "), LABEL_FONT);
}

/** The pockets in the order they are numbered in: from left to right by their left edge, then from the back to the front. */
export function numberedPockets(rings: readonly PocketRing[]): number[] {
  const boxes = rings.map((ring) => boxOfRings([ring]));
  return rings.map((_, index) => index).sort((a, b) => (boxes[a]?.minX ?? 0) - (boxes[b]?.minX ?? 0) || (boxes[a]?.minY ?? 0) - (boxes[b]?.minY ?? 0));
}

/** A spot well inside a pocket: the middle of the widest stretch across it, on seven lines. A pocket's box can have its own middle outside, as an L's does. */
export function pocketSpot(ring: PocketRing): TracePoint {
  const points = pocketRingPoints(ring);
  const box = boxOfRings([ring]) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let best = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
  let widest = 0;
  // The middle line first, so an even pocket has its spot in its middle.
  for (const share of [4, 3, 5, 2, 6, 1, 7]) {
    const y = box.minY + ((box.maxY - box.minY) * share) / 8;
    const crossings: number[] = [];
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      if ((a.y > y) !== (b.y > y)) crossings.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
    });
    crossings.sort((a, b) => a - b);
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const width = crossings[index + 1] - crossings[index];
      if (width > widest + 1e-6) {
        widest = width;
        best = { x: (crossings[index] + crossings[index + 1]) / 2, y };
      }
    }
  }
  return best;
}

/** The label of a pocket: the first with its spot in it. Two tools that came to share a pocket show one label, and have both again once they are apart. */
export function labelOfPocket(ring: PocketRing, labels: readonly ToolInsertLabel[]) {
  return labels.find((label) => pocketContains(ring, label));
}

/** A label's text as a shape lying flat at the origin, its capitals `size` mm tall. */
function labelShape(text: string, size: number): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "text");
  if (!asset) throw new Error("No shape asset for text");
  const words = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { text, font: LABEL_FONT, bevel: 0 });
  return { ...words, ...textLetterSizePatch(words, size) };
}

const boxAt = (place: { x: number; y: number; width: number; depth: number }, room = 0): PocketBox => ({
  minX: place.x - place.width / 2 - room,
  minY: place.y - place.depth / 2 - room,
  maxX: place.x + place.width / 2 + room,
  maxY: place.y + place.depth / 2 + room,
});
const boxesMeet = (a: PocketBox, b: PocketBox) => a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY;

/** Whether a straight line from a to b passes through a box. */
function lineMeetsBox(a: TracePoint, b: TracePoint, box: PocketBox) {
  let from = 0;
  let to = 1;
  for (const [start, delta, min, max] of [[a.x, b.x - a.x, box.minX, box.maxX], [a.y, b.y - a.y, box.minY, box.maxY]]) {
    if (delta === 0) {
      if (start <= min || start >= max) return false;
      continue;
    }
    const first = (min - start) / delta;
    const second = (max - start) / delta;
    from = Math.max(from, Math.min(first, second));
    to = Math.min(to, Math.max(first, second));
  }
  return from < to;
}

/**
 * The labels of the pockets there are, each where it is engraved. A label whose pocket was taken out is left out. None
 * before the typefaces have loaded (loadToolInsertLabelFonts).
 */
export function toolInsertLabelPlaces(outline: Pick<PocketOutline, "rings">, input: ToolInsertSettings): ToolInsertLabelPlace[] {
  const settings = normalizeToolInsertSettings(input);
  if (!settings.labels.length || !textFontsLoaded()) return [];
  const places: ToolInsertLabelPlace[] = [];
  outline.rings.forEach((ring, pocket) => {
    const label = labelOfPocket(ring, settings.labels);
    const box = label ? boxOfRings([ring]) : null;
    if (!label || !box) return;
    const shape = labelShape(label.text.trim(), settings.labelSize);
    const width = label.turned ? shapeDepth(shape) : shapeWidth(shape);
    const depth = label.turned ? shapeWidth(shape) : shapeDepth(shape);
    const middle = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    const gap = settings.chamfer + TOOL_INSERT_LABEL_GAP;
    const at = label.offset
      ? { x: middle.x + label.offset.x, y: middle.y + label.offset.y }
      : label.turned ? { x: box.maxX + gap + width / 2, y: middle.y } : { x: middle.x, y: box.maxY + gap + depth / 2 };
    places.push({ label, pocket, shape, ...at, width, depth, clash: false });
  });
  if (!places.length) return places;
  const pockets = outline.rings.map((ring) => ({ ring, points: pocketRingPoints(ring), box: boxOfRings([ring]) }));
  const grip = settings.gripDiameter / 2;
  return places.map((place) => {
    const own = boxAt(place);
    // A pocket is as much wider at the top as its bevel.
    const wide = boxAt(place, settings.chamfer);
    const clash = places.some((other) => other !== place && boxesMeet(own, boxAt(other)))
      || settings.grips.some((entry) => Math.hypot(entry.x - Math.min(own.maxX, Math.max(own.minX, entry.x)), entry.y - Math.min(own.maxY, Math.max(own.minY, entry.y))) < grip)
      || pockets.some(({ ring, points, box }) => box !== null && boxesMeet(wide, box)
        && (pocketContains(ring, place) || points.some((point, index) => lineMeetsBox(point, points[(index + 1) % points.length], wide))));
    return { ...place, clash };
  });
}

/** The insert as it is made: its labels in their places, and the plan of a tray that takes the pockets and the labels. */
export function toolInsertLayout(outline: PocketOutline, settings: ToolInsertSettings): ToolInsertLayout {
  const labels = toolInsertLabelPlaces(outline, settings);
  const box = outline.box && labels.reduce((all, place) => {
    const own = boxAt(place);
    return { minX: Math.min(all.minX, own.minX), minY: Math.min(all.minY, own.minY), maxX: Math.max(all.maxX, own.maxX), maxY: Math.max(all.maxY, own.maxY) };
  }, outline.box);
  return { labels, plan: toolInsertPlan(settings, box) };
}

/** A label's letters as an SVG path's data round its own middle, reading to the right, for the preview. */
export function labelPathData(place: Pick<ToolInsertLabelPlace, "shape">) {
  const letters = textGlyphShapes(place.shape);
  if (!letters) return "";
  const number = (value: number) => String(Math.round(value * 100) / 100);
  return letters.glyphs.map(({ glyph, map }) => {
    const { shape, holes } = glyph.extractPoints(letters.curveSegments);
    return [shape, ...holes].map((points) => `M${points.map((point) => {
      const at = map(point);
      return `${number(at.x)} ${number(at.z)}`;
    }).join("L")}Z`).join("");
  }).join("");
}

/**
 * The settings with a pocket's label changed. A text for a pocket without a label makes one, called `id`; an emptied text
 * takes the label away, and turning a label puts it back to its own place.
 */
export function withPocketLabel(settings: ToolInsertSettings, ring: PocketRing, patch: { text?: string; turned?: boolean; offset?: { x: number; y: number } }, id: string): Pick<ToolInsertSettings, "labels"> {
  const current = labelOfPocket(ring, settings.labels);
  if (!current) return { labels: patch.text ? [...settings.labels, { id, ...pocketSpot(ring), text: patch.text }] : settings.labels };
  if (patch.text === "") return { labels: settings.labels.filter((label) => label !== current) };
  return {
    labels: settings.labels.map((label) => {
      if (label !== current) return label;
      const next = { ...label, ...patch };
      if (patch.turned !== undefined) delete next.offset;
      return next;
    }),
  };
}

/**
 * The MCP tool's `labels`: each names its pocket by its number (numberedPockets) and may say where its middle goes, in mm
 * from the middle of the pocket. Throws with a sentence for the assistant when one is not as it must be.
 */
export function mcpToolInsertLabels(input: unknown, rings: readonly PocketRing[], order: readonly number[]): ToolInsertLabel[] {
  const wrong = `labels must be up to ${MAX_TOOL_INSERT_LABELS} objects with pocket (its number) and text, and optionally turned, or x and z together`;
  if (!Array.isArray(input) || input.length > MAX_TOOL_INSERT_LABELS) throw new Error(wrong);
  if (input.length > 0 && rings.length === 0) throw new Error("No tool was found in the picture or drawing");
  const taken = new Set<number>();
  return input.map((entry: unknown, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(wrong);
    const { pocket, text, turned, x, z } = entry as Record<string, unknown>;
    if (typeof text !== "string" || !text.trim()) throw new Error(wrong);
    if (text.length > MAX_TOOL_INSERT_LABEL_LENGTH) throw new Error(`a label's text must have at most ${MAX_TOOL_INSERT_LABEL_LENGTH} characters`);
    if (turned !== undefined && turned !== null && typeof turned !== "boolean") throw new Error("a label's turned must be true or false");
    if (typeof pocket !== "number" || !Number.isInteger(pocket) || pocket < 1 || pocket > rings.length) throw new Error(`a label's pocket must be 1 to ${rings.length}, the number of pockets found, counted from left to right`);
    if (taken.has(pocket)) throw new Error(`pocket ${pocket} has two labels: give one for each pocket`);
    taken.add(pocket);
    const hasX = x !== undefined && x !== null;
    const hasZ = z !== undefined && z !== null;
    const moved = hasX || hasZ;
    const reach = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= MAX_TOOL_INSERT_SIZE;
    if (moved && !(reach(x) && reach(z))) throw new Error(`a label's x and z go together, each -${MAX_TOOL_INSERT_SIZE} to ${MAX_TOOL_INSERT_SIZE} mm from the middle of its pocket`);
    return { id: `label-${index + 1}`, ...pocketSpot(rings[order[pocket - 1]]), text: toolInsertLabelText(text), ...(turned === true ? { turned: true } : {}), ...(moved ? { offset: { x: x as number, y: z as number } } : {}) };
  });
}

/** The pockets for the MCP tool's answer by their numbers, each with its middle from the insert's middle, its size, and its label with whether something cuts into it. */
export function mcpToolInsertPockets(outline: PocketOutline, settings: ToolInsertSettings, order: readonly number[]) {
  const { labels, plan } = toolInsertLayout(outline, settings);
  const round = (value: number) => Math.round(value * 100) / 100;
  return order.slice(0, MAX_TOOL_INSERT_LABELS).flatMap((ringIndex, index) => {
    const box = boxOfRings([outline.rings[ringIndex]]);
    const place = labels.find((entry) => entry.pocket === ringIndex);
    return box ? [{
      pocket: index + 1,
      x: round((box.minX + box.maxX) / 2 - plan.centre.x),
      z: round((box.minY + box.maxY) / 2 - plan.centre.y),
      width: round(box.maxX - box.minX),
      depth: round(box.maxY - box.minY),
      ...(place ? { label: place.label.text.trim(), labelOverlaps: place.clash } : {}),
    }] : [];
  });
}
