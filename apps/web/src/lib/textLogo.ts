import * as THREE from "three";
import type { TextLogo, TextLogoPlace, WorkplaneShape } from "@/types/layerling";

/**
 * A name tag's logo (Discussion #2604): one outline beside or above the letters. The text's box holds letters and
 * logo; the letters are laid out in their part of it and the logo in the rest, TEXT_LOGO_GAP apart, so every layer -
 * built from the same box - has them in the same place, and the layers under the letters grow round both.
 */

export const TEXT_LOGO_PLACES: readonly TextLogoPlace[] = ["left", "right", "top"];
/** The room between letters and logo, in mm. */
export const TEXT_LOGO_GAP = 3;
export const MIN_TEXT_LOGO_SIZE = 3;
export const MAX_TEXT_LOGO_SIZE = 150;
/** The size a logo starts at: about two and a half capitals of a name tag. */
export const DEFAULT_TEXT_LOGO_SIZE = 20;
/** The colour a new logo takes. */
export const DEFAULT_TEXT_LOGO_COLOR = "#f28c28";

type Box = { width: number; depth: number };

/** A text that can carry a logo: a straight line, neither curved, stretched nor set top to bottom. */
export function textTakesLogo(shape: Pick<WorkplaneShape, "kind" | "textCurved" | "textStretch" | "textVertical">) {
  return shape.kind === "text" && !shape.textCurved && !shape.textStretch && !shape.textVertical;
}

/** The logo a text lays out, or undefined: one a text cannot carry is left out. */
export function textLogoOf(shape: WorkplaneShape): TextLogo | undefined {
  const logo = shape.textLogo;
  return logo && textTakesLogo(shape) && logo.rings.length ? logo : undefined;
}

/** The logo's own box at its size, in mm. */
export function textLogoBox(logo: Pick<TextLogo, "rings" | "size">): Box {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  logo.rings.forEach((ring) => ring.forEach(([x, z]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }));
  if (!Number.isFinite(minX)) return { width: 0, depth: 0 };
  return { width: (maxX - minX) * logo.size, depth: (maxZ - minZ) * logo.size };
}

/** The box letters and logo take together, from the letters' own box. */
export function boxWithLogo(logo: TextLogo | undefined, letters: Box): Box {
  if (!logo) return letters;
  const own = textLogoBox(logo);
  if (logo.place === "top") return { width: Math.max(letters.width, own.width), depth: letters.depth + TEXT_LOGO_GAP + own.depth };
  return { width: letters.width + TEXT_LOGO_GAP + own.width, depth: Math.max(letters.depth, own.depth) };
}

/**
 * The text's box split into the letters' part and the logo's: the letters' box and where its middle stands from the
 * whole box's middle, and the logo's middle. Seen from above the letters read along +x with their tops towards -z.
 */
export function textLogoSplit(logo: TextLogo | undefined, box: Box): { letters: Box; lettersMiddle: { x: number; z: number }; logoMiddle: { x: number; z: number } } {
  if (!logo) return { letters: box, lettersMiddle: { x: 0, z: 0 }, logoMiddle: { x: 0, z: 0 } };
  const own = textLogoBox(logo);
  if (logo.place === "top") {
    const depth = Math.max(1, box.depth - TEXT_LOGO_GAP - own.depth);
    return { letters: { width: box.width, depth }, lettersMiddle: { x: 0, z: (box.depth - depth) / 2 }, logoMiddle: { x: 0, z: -box.depth / 2 + own.depth / 2 } };
  }
  const width = Math.max(1, box.width - TEXT_LOGO_GAP - own.width);
  const side = logo.place === "left" ? -1 : 1;
  return {
    letters: { width, depth: box.depth },
    lettersMiddle: { x: -side * (box.width - width) / 2, z: 0 },
    logoMiddle: { x: side * (box.width / 2 - own.width / 2), z: 0 },
  };
}

/**
 * The logo's outline as shapes for the text's glyphs: its rings, set at its size about its middle, each outer ring with
 * the rings inside it as holes (the even-odd nesting a traced outline has), x along +x and z along the shape's y.
 */
export function textLogoShapes(logo: TextLogo): THREE.Shape[] {
  const own = textLogoBox(logo);
  // The rings' own middle, so the logo is centred on its place.
  let minX = Infinity;
  let minZ = Infinity;
  logo.rings.forEach((ring) => ring.forEach(([x, z]) => {
    minX = Math.min(minX, x);
    minZ = Math.min(minZ, z);
  }));
  const cx = minX * logo.size + own.width / 2;
  const cz = minZ * logo.size + own.depth / 2;
  const rings = logo.rings
    .filter((ring) => ring.length >= 3)
    .map((ring) => ring.map(([x, z]) => new THREE.Vector2(x * logo.size - cx, z * logo.size - cz)));
  const inside = (point: THREE.Vector2, ring: THREE.Vector2[]) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  // How many rings each ring lies in: even is an outline, odd a hole in the ring just around it.
  const depthOf = rings.map((ring, index) => rings.filter((other, j) => j !== index && inside(ring[0], other)).length);
  const area = (ring: THREE.Vector2[]) => Math.abs(THREE.ShapeUtils.area(ring));
  const shapes: { shape: THREE.Shape; ring: THREE.Vector2[]; depth: number }[] = [];
  rings.forEach((ring, index) => {
    if (depthOf[index] % 2 === 0) shapes.push({ shape: new THREE.Shape(ring), ring, depth: depthOf[index] });
  });
  rings.forEach((ring, index) => {
    if (depthOf[index] % 2 === 0) return;
    // The smallest outline one level out that holds it.
    const owner = shapes
      .filter((candidate) => candidate.depth === depthOf[index] - 1 && inside(ring[0], candidate.ring))
      .sort((a, b) => area(a.ring) - area(b.ring))[0];
    owner?.shape.holes.push(new THREE.Path(ring));
  });
  return shapes.map(({ shape }) => shape);
}

type Point = { x: number; z: number };

/**
 * Where a ring crosses a line: along z = at (across = false) the x of each crossing, along x = at (across = true) the z.
 */
function crossings(rings: Point[][], at: number, across: boolean): number[] {
  const hits: number[] = [];
  rings.forEach((ring) => {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      const [ua, ub, va, vb] = across ? [a.x, b.x, a.z, b.z] : [a.z, b.z, a.x, b.x];
      if ((ua > at) !== (ub > at)) hits.push(va + ((at - ua) * (vb - va)) / (ub - ua));
    }
  });
  return hits;
}

/** How far the bridge reaches into letters and logo, in mm, so the layers' union joins it to both. */
const TEXT_LOGO_BRIDGE_OVERLAP = 0.3;
/** How many lines the bridge's edges are followed along. */
const TEXT_LOGO_BRIDGE_LINES = 64;

/**
 * The piece that fills the gap between logo and letters (Discussion #2604), for the layers under the letters: across
 * the stretch where both stand side by side (left/right) or one above the other (top), from the logo's outline to the
 * letters' outline, so those layers are one piece whatever the logo's shape and however little they grow. It follows
 * both outlines and reaches just into them, so it fills only the gap, never a hole inside a letter or the logo. The
 * rings are in workplane mm (x, z); null when they share no stretch.
 */
export function textLogoBridge(place: TextLogoPlace, logo: Point[][], letters: Point[][]): Point[] | null {
  const across = place === "top";
  const span = (rings: Point[][]) => {
    let min = Infinity;
    let max = -Infinity;
    rings.forEach((ring) => ring.forEach((point) => {
      const value = across ? point.x : point.z;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }));
    return { min, max };
  };
  const a = span(logo);
  const b = span(letters);
  const from = Math.max(a.min, b.min);
  const to = Math.min(a.max, b.max);
  if (!(to > from)) return null;
  // The logo's edge towards the letters and the letters' edge towards the logo, line by line.
  const towards = place === "left" || place === "top" ? 1 : -1;
  const near = (values: number[], side: number) => (side > 0 ? Math.max(...values) : Math.min(...values));
  const logoEdge: Point[] = [];
  const lettersEdge: Point[] = [];
  for (let step = 0; step <= TEXT_LOGO_BRIDGE_LINES; step += 1) {
    // Just inside the stretch's ends, so a flat top or bottom is met rather than grazed.
    const at = from + (to - from) * (0.002 + (0.996 * step) / TEXT_LOGO_BRIDGE_LINES);
    const own = crossings(logo, at, across);
    const theirs = crossings(letters, at, across);
    if (!own.length || !theirs.length) continue;
    const start = near(own, towards) - towards * TEXT_LOGO_BRIDGE_OVERLAP;
    const end = near(theirs, -towards) + towards * TEXT_LOGO_BRIDGE_OVERLAP;
    if ((end - start) * towards <= 0) continue;
    logoEdge.push(across ? { x: at, z: start } : { x: start, z: at });
    lettersEdge.push(across ? { x: at, z: end } : { x: end, z: at });
  }
  if (logoEdge.length < 2) return null;
  const ring = [...logoEdge, ...lettersEdge.reverse()];
  // Counter-clockwise, as an outline is.
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += (ring[j].x - ring[i].x) * (ring[j].z + ring[i].z);
  return area < 0 ? ring.reverse() : ring;
}

/** A logo's rings brought to its longer side 1, about the middle of its box; null when nothing is left. */
export function normalizedLogoRings(rings: [number, number][][]): [number, number][][] | null {
  const kept = rings.filter((ring) => ring.length >= 3);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  kept.forEach((ring) => ring.forEach(([x, z]) => {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }));
  const side = Math.max(maxX - minX, maxZ - minZ);
  if (!kept.length || !(side > 0)) return null;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  return kept.map((ring) => ring.map(([x, z]) => [round((x - cx) / side), round((z - cz) / side)] as [number, number]));
}

/** A logo read from a file or an agent: rings of number pairs, a size, a place and what it draws; undefined when not one. */
export function normalizeTextLogo(value: unknown): TextLogo | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.rings)) return undefined;
  // A ring needs three points to be an outline; shorter ones would only skew the logo's box.
  const rings = raw.rings.filter((ring): ring is unknown[] => Array.isArray(ring)).map((ring) => ring
    .filter((point): point is [number, number] => Array.isArray(point) && point.length === 2 && point.every((n) => typeof n === "number" && Number.isFinite(n))))
    .filter((ring) => ring.length >= 3);
  const size = typeof raw.size === "number" && Number.isFinite(raw.size) ? Math.min(MAX_TEXT_LOGO_SIZE, Math.max(MIN_TEXT_LOGO_SIZE, raw.size)) : DEFAULT_TEXT_LOGO_SIZE;
  const place = TEXT_LOGO_PLACES.includes(raw.place as TextLogoPlace) ? (raw.place as TextLogoPlace) : "left";
  const draw = raw.draw === "without" || raw.draw === "only" ? raw.draw : "with";
  if (!rings.some((ring) => ring.length >= 3)) return undefined;
  const color = typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : undefined;
  return { rings, size, place, draw, ...(color ? { color } : {}), ...(typeof raw.name === "string" && raw.name ? { name: raw.name } : {}) };
}
