import * as THREE from "three";
import { regularPolygonAspect, regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";

/** Unterhalb davon gilt die Deckflaeche als Spitze. */
export const MIN_PYRAMID_TOP = 0.05;

/**
 * Die vierseitige Pyramide steht auf ihren Ecken, nicht auf ihren Flaechen -
 * sonst waere ihre Grundflaeche eine Raute statt eines Rechtecks. Ein halber
 * Schritt Versatz bringt die Ecken auf die Kanten des Rahmens.
 */
function angleOffsetFor(sides: number) {
  return sides === 4 ? Math.PI / 4 : 0;
}

/** The turn of the base polygon, for whoever needs the middle of the base (alignCenter.ts). */
export const pyramidAngleOffset = angleOffsetFor;

export function normalizePyramidTop(value: number | undefined, base: number) {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(Math.max(0, value as number), Math.max(0, base * 4));
  return clamped < MIN_PYRAMID_TOP ? 0 : clamped;
}

function cleanSides(sides: number | undefined) {
  return Math.max(3, Math.round(Number.isFinite(sides) ? (sides as number) : 4));
}

/** The size a new pyramid starts with: all sides of its base alike, the longer measure 20 mm (#2790). */
export function pyramidDefaultDimensions(sides?: number) {
  const count = cleanSides(sides);
  const aspect = regularPolygonAspect(count, angleOffsetFor(count));
  const longest = Math.max(aspect.width, aspect.depth);
  return { width: (20 * aspect.width) / longest, depth: (20 * aspect.depth) / longest, height: 20 };
}

/**
 * What changes with the number of sides (#2790): width and depth follow, so a base with equal sides keeps them equal
 * and a stretched one stays as stretched, and the longer of the two measures stays. The top follows by the same
 * factors. From then on the tip stands over the middle of the base, also in a design saved before it did.
 */
export function pyramidSidesPatch(
  shape: { sides?: number; topWidth?: number; topDepth?: number },
  nextSides: number,
  width: number,
  depth: number,
  minSize = 0.01,
) {
  const from = cleanSides(shape.sides);
  const sides = cleanSides(nextSides);
  if (from === sides) return { sides, width, depth, topWidth: shape.topWidth, topDepth: shape.topDepth, pyramidCentred: true };
  const current = regularPolygonAspect(from, angleOffsetFor(from));
  const next = regularPolygonAspect(sides, angleOffsetFor(sides));
  const rawWidth = (width / current.width) * next.width;
  const rawDepth = (depth / current.depth) * next.depth;
  const keep = Math.max(width, depth) / Math.max(rawWidth, rawDepth);
  const nextWidth = Math.max(minSize, rawWidth * keep);
  const nextDepth = Math.max(minSize, rawDepth * keep);
  return {
    sides,
    width: nextWidth,
    depth: nextDepth,
    topWidth: shape.topWidth ? (shape.topWidth * nextWidth) / width : shape.topWidth,
    topDepth: shape.topDepth ? (shape.topDepth * nextDepth) / depth : shape.topDepth,
    pyramidCentred: true,
  };
}

/**
 * Where the tip, or the middle of the top, stands: over the middle of the base (#2790). With an odd number of sides
 * that is not the middle of the box, where a design saved before (`centred` missing) keeps it.
 */
export function pyramidTopMiddle(sides: number | undefined, width: number, depth: number, centred: boolean | undefined) {
  if (!centred) return { x: 0, z: 0 };
  const count = cleanSides(sides);
  const fit = regularPolygonFootprintScale(width, depth, count, angleOffsetFor(count));
  return { x: fit.offsetX, z: fit.offsetZ };
}

/** The corners of the top: the same polygon in the top's measures, its middle over the base's once `centred`. */
export function pyramidTopOutline(sides: number, width: number, depth: number, topWidth: number, topDepth: number, centred: boolean | undefined) {
  const corners = outline(sides, topWidth, topDepth);
  if (!centred) return corners;
  const base = pyramidTopMiddle(sides, width, depth, true);
  const own = pyramidTopMiddle(sides, topWidth, topDepth, true);
  return corners.map(([x, z]) => [x + base.x - own.x, z + base.z - own.z] as const);
}

/** Die Umrisspunkte eines Vielecks, das den Rahmen genau ausfuellt. */
function outline(sides: number, width: number, depth: number) {
  const count = Math.max(3, Math.round(sides));
  const offset = angleOffsetFor(count);
  const fit = regularPolygonFootprintScale(width, depth, count, offset);
  return Array.from({ length: count }, (_unused, index) => {
    const angle = (index / count) * Math.PI * 2 + offset;
    return [Math.sin(angle) * fit.x + fit.offsetX, Math.cos(angle) * fit.z + fit.offsetZ] as const;
  });
}

/** The corners of the base or the top, for the exact body (cadProfileExtrusion.ts). */
export const pyramidOutline = outline;

/**
 * Eine Pyramide mit Deckflaeche - ohne sie laeuft sie wie bisher in einer
 * Spitze zusammen. Oben und unten sind eigene Masse, damit ein Stumpf auch
 * dann moeglich ist, wenn Laenge und Breite sich unterschiedlich verjuengen.
 */
export function createPyramidGeometry(
  width: number,
  height: number,
  depth: number,
  sides = 4,
  topWidth = 0,
  topDepth = 0,
  centred = false,
) {
  const count = Math.max(3, Math.round(Number.isFinite(sides) ? sides : 4));
  const safeHeight = Math.max(0.01, Number.isFinite(height) ? height : 10);
  const safeWidth = Math.max(0.01, Number.isFinite(width) ? width : 10);
  const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : 10);
  const base = outline(count, safeWidth, safeDepth);
  const cappedTopWidth = normalizePyramidTop(topWidth, safeWidth);
  const cappedTopDepth = normalizePyramidTop(topDepth, safeDepth);
  const pointed = cappedTopWidth <= 0 || cappedTopDepth <= 0;
  const top = pointed ? null : pyramidTopOutline(count, safeWidth, safeDepth, cappedTopWidth, cappedTopDepth, centred);
  const middle = pyramidTopMiddle(count, safeWidth, safeDepth, centred);

  const positions: number[] = [];
  const indices: number[] = [];
  const push = (x: number, y: number, z: number) => {
    const index = positions.length / 3;
    positions.push(x, y, z);
    return index;
  };

  const bottomRing = base.map(([x, z]) => push(x, 0, z));
  const topRing = top ? top.map(([x, z]) => push(x, safeHeight, z)) : null;
  const apex = topRing ? null : push(middle.x, safeHeight, middle.z);

  // Die Umrisspunkte laufen wie bei den uebrigen Koerpern ueber Sinus und
  // Kosinus, also im Uhrzeigersinn von oben - danach richtet sich die
  // Reihenfolge der Dreiecke, damit sie nach aussen schauen.
  const bottomCentre = push(0, 0, 0);
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    indices.push(bottomCentre, bottomRing[next], bottomRing[index]);
  }

  if (topRing) {
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      indices.push(bottomRing[index], topRing[next], topRing[index]);
      indices.push(bottomRing[index], bottomRing[next], topRing[next]);
    }
    const topCentre = push(middle.x, safeHeight, middle.z);
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      indices.push(topCentre, topRing[index], topRing[next]);
    }
  } else {
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      indices.push(bottomRing[index], bottomRing[next], apex as number);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry.toNonIndexed();
}
