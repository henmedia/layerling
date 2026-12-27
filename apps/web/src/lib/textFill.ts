import * as THREE from "three";
import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { flushLayerSolid } from "@/lib/flushLayers";
import { withTagCableChannel } from "@/lib/tagCable";
import { cachedBackInside, fittedBackInside, tagLayerSolid } from "@/lib/tagBack";
import { extrudeOutline, type OutlinePoint } from "@/lib/gearGeometry";
import { maxTextEdgeSize, normalizeTextEdge, textEdgeProfile, textEdgeSide, textHasEdge } from "@/lib/textEdge";
import { loftedTextEdge } from "@/lib/textEdgeLoft";
import { freeManifold, kernelBroke, loadedManifoldRuntime, manifoldFaults, manifoldGaveUpOn, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { normalizeSketchStroke, strokeRegion, type Keep } from "@/lib/sketchStroke";
import { createTextGeometry, emptyTextGeometry, freeKeyringStrip, keyringBandCenter, keyringEarRadius, textFillExtent, textGlyphCharacters, textGlyphShapes, textKeyringCenters, textKeyringsOf, textLetterBox, textLetterOffset, textTakesPlate } from "@/lib/textGeometry";
import { customFontRevision, fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import type { TextEdge, TextKeyringSide, WorkplaneShape } from "@/types/layerling";

/**
 * Fill modes for the Text shape (#215, as similar tools's): instead of the filled letters, a line
 * round them - outside, inside or centred on their outline - the letters widened by that line
 * ("Wider", a base layer for a multicolour name tag), and the silhouette without the counters.
 * The letters are the same glyph outlines the edge tool uses, flattened to points at the
 * display's resolution; Manifold's 2D kernel does the widening and the union, and each loose
 * piece of the result is extruded on its own, so the edge tool can still take the pieces apart.
 */

export type TextFillComponent = { outer: OutlinePoint[]; holes: OutlinePoint[][] };

/** Whether this text is drawn through the fill path at all - a key ring hole (#215) is cut there too. */
export function textHasFill(shape: WorkplaneShape) {
  return shape.kind === "text" && (Boolean(normalizeSketchStroke(shape.textStroke)) || Boolean(shape.textSilhouette) || textKeyringsOf(shape).length > 0 || Boolean(shape.textFlush?.pocket) || Boolean(shape.textBack) || Boolean(shape.textLogo) || textTakesPlate(shape));
}

const signedArea = (points: OutlinePoint[]) => points.reduce((sum, point, index) => {
  const next = points[(index + 1) % points.length];
  return sum + point.x * next.z - next.x * point.z;
}, 0) / 2;

/**
 * The filled outline of the text as loose pieces, each an outer ring with its holes, all rings
 * running the same way round (what extrudeOutline wants). Null when nothing is left, or when
 * the text has no fill mode.
 */
export function textFillComponents(runtime: ManifoldToplevel, shape: WorkplaneShape): TextFillComponent[] | null {
  if (!textHasFill(shape)) return null;
  const made: CrossSection[] = [];
  const keep: Keep = (section) => {
    made.push(section);
    return section;
  };
  try {
    const result = textBodyRegion(runtime, keep, shape);
    if (!result) return null;
    const components: TextFillComponent[] = [];
    for (const piece of result.decompose().map(keep)) {
      const rings = piece.toPolygons().map((polygon) => polygon.map(([x, z]) => ({ x, z })));
      const outer = rings.filter((ring) => signedArea(ring) > 0).sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)))[0];
      if (!outer) continue;
      // Holes come the other way round; extrudeOutline wants every ring to run like the outer one.
      const holes = rings.filter((ring) => ring !== outer && signedArea(ring) < 0).map((ring) => [...ring].reverse());
      components.push({ outer, holes });
    }
    return components.length ? components : null;
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/**
 * The outline a text fills, whatever its fill mode: the letters with the fill's line or widening,
 * a key ring's ear and hole. Null when nothing is left.
 */
function textBodyRegion(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape): CrossSection | null {
  const filled = textRegion(runtime, keep, shape);
  if (!filled) return null;
  const eared = withKeyringEar(runtime, keep, shape, filled);
  // The silhouette has no holes at all: dropping each letter's counters is not enough once a
  // wider outline makes neighbouring letters touch and close a pocket between them (#215,
  // "Arany" 1.5 mm wider kept one between n and y). Only the outer rings stay - before the
  // key ring hole is cut, which stays.
  const closed = shape.textSilhouette ? withoutHoles(runtime, keep, eared) : eared;
  const result = keep(withKeyringHole(runtime, keep, shape, closed).simplify(1e-6));
  return result.area() > 1e-9 ? result : null;
}

/** The letters with the fill's line or widening, before any key ring: null without letters. */
function textRegion(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape): CrossSection | null {
  const stroke = normalizeSketchStroke(shape.textStroke);
  const glyphs = textGlyphShapes(shape);
  if (!glyphs) return null;
  const letters = glyphs.glyphs.map(({ glyph, map }) => {
    const sampled = glyph.extractPoints(glyphs.curveSegments);
    const rings = (shape.textSilhouette ? [sampled.shape] : [sampled.shape, ...sampled.holes])
      .map((ring) => ring.map((point) => map(point)))
      .map((ring) => ring.map((point) => [point.x, point.z] as [number, number]))
      .filter((ring) => ring.length >= 3);
    return rings.length ? keep(new runtime.CrossSection(rings, "EvenOdd")) : null;
  }).filter((letter): letter is CrossSection => Boolean(letter));
  if (!letters.length) return null;
  const region = keep(runtime.CrossSection.union(letters));
  return stroke ? strokeRegion(keep, region, stroke) : region;
}

/**
 * How far the text's outline - the letters with the fill's line or widening, no key ring -
 * reaches towards a side, from the middle of the letters, within `halfBand` either side of the
 * line through that middle (#215), or `shift` mm along the side off it (#671): where a key ring
 * tab's flat end meets the plate. Null when none of the outline is in the band.
 */
export function textOutlineReach(runtime: ManifoldToplevel, shape: WorkplaneShape, side: TextKeyringSide, halfBand: number, shift = 0): number | null {
  const made: CrossSection[] = [];
  const keep: Keep = (section) => {
    made.push(section);
    return section;
  };
  try {
    const near = outlineInBand(runtime, keep, shape, side, halfBand, shift);
    if (!near) return null;
    const middle = textLetterOffset(shape);
    const reach = near.bounds();
    // Seen from above the letters read along +x with their tops towards -z.
    return side === "right" ? reach.max[0] - middle.x : side === "left" ? middle.x - reach.min[0] : middle.z - reach.min[1];
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** The text's outline, no key ring, within `halfBand` either side of the line through the letters' middle (moved `shift` along the side) towards a side; null when empty. */
function outlineInBand(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape, side: TextKeyringSide, halfBand: number, shift: number): CrossSection | null {
  const region = textRegion(runtime, keep, shape);
  if (!region || region.isEmpty()) return null;
  const { min, max } = region.bounds();
  const middle = keyringBandCenter(textLetterOffset(shape), side, shift);
  const [x0, z0, x1, z1] = side === "top" ? [middle.x - halfBand, min[1], middle.x + halfBand, max[1]] : [min[0], middle.z - halfBand, max[0], middle.z + halfBand];
  const band = keep(new runtime.CrossSection([[[x0, z0], [x1, z0], [x1, z1], [x0, z1]]], "Positive"));
  const near = keep(region.intersect(band));
  return near.isEmpty() ? null : near;
}

/**
 * Where a key ring hole's middle (#215) stands `clearance` clear of the text's outline - the
 * letters with the fill's line or widening, no key ring - on the line through the letters'
 * middle towards a side: its distance from that middle. Only the outline within `halfBand`
 * either side of that line counts, the band the tab runs in. The line can be moved `shift` mm
 * along the side (#671). Null when none of it is there.
 */
export function textOutlineClearance(runtime: ManifoldToplevel, shape: WorkplaneShape, side: TextKeyringSide, halfBand: number, clearance: number, shift = 0): number | null {
  const made: CrossSection[] = [];
  const keep: Keep = (section) => {
    made.push(section);
    return section;
  };
  try {
    const near = outlineInBand(runtime, keep, shape, side, halfBand, shift);
    if (!near) return null;
    const middle = textLetterOffset(shape);
    const line = keyringBandCenter(middle, side, shift);
    const top = side === "top";
    // Along the side (s, outwards) and across it (v), from the letters' middle; seen from above
    // the letters read along +x with their tops towards -z.
    const along = ([x, z]: readonly number[]) => (side === "right" ? x - middle.x : side === "left" ? middle.x - x : middle.z - z);
    const across = ([x, z]: readonly number[]) => (top ? x - line.x : z - line.z);
    // A point of the outline at (s, v) keeps the middle clear from s + sqrt(c² - v²) on; the
    // furthest such place over the outline's edges is where the middle goes. Along an edge that
    // is a concave function, so a ternary search finds its top.
    let furthest = -Infinity;
    for (const ring of near.toPolygons()) {
      ring.forEach((start, index) => {
        const end = ring[(index + 1) % ring.length];
        const [s0, v0, s1, v1] = [along(start), across(start), along(end), across(end)];
        // Only the part of the edge within the clearance across the line can come that close.
        let low = 0;
        let high = 1;
        if (v1 !== v0) {
          const a = (-clearance - v0) / (v1 - v0);
          const b = (clearance - v0) / (v1 - v0);
          low = Math.max(low, Math.min(a, b));
          high = Math.min(high, Math.max(a, b));
        } else if (Math.abs(v0) > clearance) return;
        if (low > high) return;
        const reach = (t: number) => {
          const v = v0 + t * (v1 - v0);
          return s0 + t * (s1 - s0) + Math.sqrt(Math.max(0, clearance * clearance - v * v));
        };
        for (let step = 0; step < 60 && high - low > 1e-9; step += 1) {
          const left = low + (high - low) / 3;
          const right = high - (high - low) / 3;
          if (reach(left) < reach(right)) low = left;
          else high = right;
        }
        furthest = Math.max(furthest, reach((low + high) / 2));
      });
    }
    return Number.isFinite(furthest) ? furthest : null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** The outline with only its outer rings: every hole filled, whatever made it. */
function withoutHoles(runtime: ManifoldToplevel, keep: Keep, section: CrossSection): CrossSection {
  const area = (ring: [number, number][]) => ring.reduce((sum, [x, z], index) => {
    const [nextX, nextZ] = ring[(index + 1) % ring.length];
    return sum + x * nextZ - nextX * z;
  }, 0) / 2;
  const outers = section.toPolygons().filter((ring) => area(ring as [number, number][]) > 0);
  return outers.length ? keep(new runtime.CrossSection(outers, "Positive")) : section;
}

/** A key ring hole's disc of this radius round its middle (#215). */
function keyringDisc(runtime: ManifoldToplevel, keep: Keep, center: { x: number; z: number }, radius: number) {
  return keep(keep(runtime.CrossSection.circle(radius, 64)).translate([center.x, center.z]));
}

/** The key ring holes (#215, Discussion #2690) through the outline, on every layer that has them. */
function withKeyringHole(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape, outline: CrossSection): CrossSection {
  const rings = textKeyringCenters(shape);
  if (!rings.length) return outline;
  let result = outline;
  for (const { keyring, center } of rings) {
    result = keep(result.subtract(keyringDisc(runtime, keep, center, keyring.diameter / 2)));
  }
  return result;
}

/**
 * The ear(s) of the key ring hole(s) (#215, Discussion #2690), on the bottom layer: a straight-sided tab sticking straight
 * out from the middle of its side (or where `along` moved it, #671), as wide as the hole and a 1.75 mm wall either side, its far
 * end a half circle round the hole. Inwards the tab runs on until it overlaps the outline by half its width, wherever the
 * letters end on that side, so the two are one piece; outside the plate it stays a clean tab.
 */
function withKeyringEar(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape, filled: CrossSection): CrossSection {
  const rings = textKeyringCenters(shape);
  if (!rings.length) return filled;
  let outline = filled;
  const rectangle = (x0: number, z0: number, x1: number, z1: number) => keep(new runtime.CrossSection([[
    [Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)],
  ]], "Positive"));
  const middle = textLetterOffset(shape);
  for (const { keyring, center } of rings) {
    if (!keyring.ear) continue;
    const disc = (radius: number) => keyringDisc(runtime, keep, center, radius);
    if (keyring.free) {
      // A free ear (#598) is drawn as it was placed: the disc round the hole and the strip towards the tag.
      const strip = keep(new runtime.CrossSection([freeKeyringStrip(center, keyring.diameter, keyring.free)], "Positive"));
      outline = keep(keep(outline.add(strip)).add(disc(keyringEarRadius(keyring.diameter))));
    } else if (!filled.isEmpty()) {
      const radius = keyringEarRadius(keyring.diameter);
      const { min, max } = filled.bounds();
      const top = keyring.side === "top";
      // The band the tab runs in, across the whole plate outline (measured against `filled` so a second ear stays independent).
      const band = top ? rectangle(center.x - radius, min[1], center.x + radius, max[1]) : rectangle(min[0], center.z - radius, max[0], center.z + radius);
      const near = keep(filled.intersect(band));
      let inner: number;
      if (near.isEmpty()) inner = top ? middle.z : middle.x;
      else {
        const reach = near.bounds();
        inner = keyring.side === "right" ? reach.max[0] - radius : keyring.side === "left" ? reach.min[0] + radius : reach.min[1] + radius;
      }
      const tab = top ? rectangle(center.x - radius, inner, center.x + radius, center.z) : rectangle(inner, center.z - radius, center.x, center.z + radius);
      outline = keep(keep(outline.add(tab)).add(disc(radius)));
    }
  }
  return outline;
}

/** One piece as a body: the pieces are merged in order, so a piece's triangles stay together. */
export function textFillPieceGeometry(component: TextFillComponent, height: number) {
  return extrudeOutline(component.outer, component.holes, height);
}

/**
 * The text's fill as one closed body, extruded by the 2D kernel: the region of the letters with the fill's
 * line or widening and the key ring, from the floor to the text's height, standing the way the text does.
 * Null when the kernel makes nothing of it, so the pieces built by hand take over.
 */
export function textFillClosedGeometry(runtime: ManifoldToplevel, shape: WorkplaneShape): THREE.BufferGeometry | null {
  return textFillClosedResult(runtime, shape).geometry;
}

function textFillClosedResult(runtime: ManifoldToplevel, shape: WorkplaneShape): { geometry: THREE.BufferGeometry | null; empty: boolean } {
  if (!textHasFill(shape)) return { geometry: null, empty: false };
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    if (shape.textBack) {
      // Text on the back: sunk into the bottom layer's underside, or, for its fill, the letters alone (tagBack.ts),
      // kept inside the layer's outline. The fill has the bottom layer's outline, so both are cut off alike. The view,
      // the snapping and the export each ask for the same body: it is built once and remembered.
      const key = textBackSolidKey(shape);
      const known = backSolidCache.get(key);
      if (known !== undefined) {
        backSolidCache.delete(key);
        backSolidCache.set(key, known);
      }
      const solid = known !== undefined ? known : (() => {
        if (shape.textBackFill) return tagLayerSolid(null, null, 0, 0, textBackInside(runtime, keep as Keep, shape).region, shape.height);
        const own = textBodyRegion(runtime, keep as Keep, shape);
        if (!own) return null;
        const back = textBackInside(runtime, keep as Keep, shape, own).region;
        const pocket = flushPocketRegion(runtime, keep as Keep, shape);
        return tagLayerSolid(own, pocket, shape.height, pocket && shape.textFlush ? shape.textFlush.depth : 0, back, shape.textBack!.depth);
      })();
      if (known === undefined) {
        backSolidCache.set(key, solid);
        trimByteLru(backSolidCache, BACK_SOLID_CACHE_SIZE, BACK_SOLID_CACHE_BYTES, (entry) => (entry ? entry.positions.byteLength + entry.indices.byteLength : 0));
      }
      return solid ? { geometry: indexedGeometry(solid.positions, solid.indices), empty: false } : { geometry: null, empty: true };
    }
    const region = textBodyRegion(runtime, keep as Keep, shape);
    if (!region) return { geometry: null, empty: true };
    const flushed = flushPocketRegion(runtime, keep as Keep, shape);
    if (flushed && shape.textFlush) {
      // A layer laid in flush (#215): the layer above it lies in a pocket in its top.
      const solid = flushLayerSolid(runtime, region, flushed, shape.height, shape.textFlush.depth);
      return solid ? { geometry: indexedGeometry(solid.positions, solid.indices), empty: false } : { geometry: null, empty: true };
    }
    return { geometry: extrudedRegionGeometry(keep, region, shape.height), empty: false };
  } catch (error) {
    // The fill of a back text has no plain form (textDisplayGeometry): with a kernel that broke it stood as a dot in the file.
    if (noteManifoldFault(error) && shape.textBackFill) throw error;
    return { geometry: null, empty: false };
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/**
 * A name tag layer's outline without its key ring ear, where its letters stand in it: what the back text is kept inside
 * (tagBack.ts), so no letter runs into the tab or round the hole. Null when nothing is left.
 */
function textPlateRegion(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape): CrossSection | null {
  const { textKeyring: _keyring, textKeyring2: _keyring2, textFlush: _flush, textBack: _back, textBackFill: _fill, ...plain } = shape;
  const letters = textLetterBox(shape);
  const reach = textFillExtent(shape);
  const width = letters.width + 2 * reach;
  const depth = letters.depth + 2 * reach;
  const region = textRegion(runtime, keep, { ...plain, width, depth, size: Math.max(width, depth) });
  if (!region || region.isEmpty()) return null;
  const middle = textLetterOffset(shape);
  const placed = middle.x || middle.z ? keep(region.translate([middle.x, middle.z])) : region;
  return shape.textSilhouette ? withoutHoles(runtime, keep, placed) : placed;
}

/**
 * A bottom layer with back text, or its fill, as built: by what it is made of, not where it stands or its colour, and by
 * which letters its fonts had (customFontRevision), so a tag opened before its font arrived is built again once it has.
 */
const BACK_SOLID_CACHE_SIZE = 16;
const BACK_SOLID_CACHE_BYTES = 96 * 1024 * 1024;
const backSolidCache = new Map<string, { positions: Float32Array; indices: Uint32Array } | null>();

export function clearTextBackSolidCache() {
  backSolidCache.clear();
}
registerSessionCacheCleanup(clearTextBackSolidCache);

function textBackSolidKey(shape: WorkplaneShape) {
  const { id: _id, name: _name, color: _color, x: _x, z: _z, elevation: _elevation, rotation: _rotation, rotationX: _rx, rotationZ: _rz, locked: _locked, hidden: _hidden, ...made } = shape;
  return JSON.stringify([made, customFontRevision(shape.font), customFontRevision(shape.textBack?.font)]);
}

/**
 * A name tag layer's back text kept inside its outline without the ear (tagBack.ts), worked out once for the layer, its
 * fill and the card: remembered by what the outline and the text are made of. `own` is the layer's outline if known.
 */
function textBackInside(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape, own?: CrossSection | null) {
  const back = shape.textBack!;
  const { id: _id, name: _name, color: _color, x: _x, z: _z, elevation: _elevation, height: _height, rotation: _rotation, rotationX: _rx, rotationZ: _rz, textFlush: _flush, textBackFill: _fill, textEdge: _edge, locked: _locked, hidden: _hidden, ...outline } = shape;
  // The outline's letters and the back text's, as their fonts have them now (customFontRevision).
  const key = JSON.stringify({ ...outline, textBack: { text: back.text, size: back.size, font: back.font }, fonts: [customFontRevision(shape.font), customFontRevision(back.font)] });
  return cachedBackInside(runtime, keep, key, () => {
    // Without an ear the layer's own outline is the plate; with one, the plate is worked out without it.
    const plate = shape.textKeyring || shape.textKeyring2 ? textPlateRegion(runtime, keep, shape) : own ?? textPlateRegion(runtime, keep, shape);
    return plate ? fittedBackInside(runtime, keep, back, textLetterOffset(shape), plate) : { region: null, clipped: false };
  });
}

/**
 * How a name tag's bottom layer fits its back text (tagBack.ts): `size` when it was made smaller to fit, `clipped` when
 * some of it is cut off at the outline all the same. Nothing of either without the 2D kernel.
 */
export function textBackFit(runtime: ManifoldToplevel, shape: WorkplaneShape): { clipped: boolean; size?: number; empty?: boolean } {
  // By what it is made of: a tag's layers are read from its group anew each time.
  const what = () => `back fit ${textBackSolidKey(shape)}`;
  if (!shape.textBack || (manifoldFaults() > 0 && manifoldGaveUpOn(what()))) return { clipped: false };
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const { region, clipped, size } = textBackInside(runtime, keep as Keep, shape);
    return { clipped, ...(size !== undefined ? { size } : {}), ...(!region ? { empty: true } : {}) };
  } catch (error) {
    noteManifoldFault(error, what());
    return { clipped: false };
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/**
 * The pocket a name tag layer laid in flush (#215) has in its top: the outline of the layer above it - the same letters with
 * that layer's widening, corners and holes, without a key ring. Null when the layer has none.
 */
function flushPocketRegion(runtime: ManifoldToplevel, keep: Keep, shape: WorkplaneShape): CrossSection | null {
  const above = flushPocketShape(shape);
  if (!above) return null;
  const region = textRegion(runtime, keep, above);
  if (!region || region.isEmpty()) return null;
  const middle = textLetterOffset(shape);
  const placed = middle.x || middle.z ? keep(region.translate([middle.x, middle.z])) : region;
  return above.textSilhouette ? withoutHoles(runtime, keep, placed) : placed;
}

/**
 * The layer above a name tag layer laid in flush, as a text of its own whose outline is the pocket: fitted like that
 * layer, round the middle of its own box (textLetterOffset puts it into this layer's). Null when the layer has no pocket.
 */
export function flushPocketShape(shape: WorkplaneShape): WorkplaneShape | null {
  const pocket = shape.textFlush?.pocket;
  if (!pocket) return null;
  const { textKeyring: _keyring, textKeyring2: _keyring2, textStroke: _stroke, textSilhouette: _silhouette, textPlate: _plate, textFlush: _flush, textBack: _back, textBackFill: _fill, textEdge: _edge, textCable: _cable, ...plain } = shape;
  const stroke = pocket.grow > 0 ? { width: pocket.grow, align: "grow" as const, join: pocket.join ?? "round", cap: "flat" as const } : undefined;
  // The letters are fitted into a text's box less its fill's reach and its ear: the layer above has a box of its own
  // round the same letters, and the letters stand where they stand in this layer (off its middle beside an ear).
  const letters = textLetterBox(shape);
  const reach = textFillExtent({ textStroke: stroke });
  const width = letters.width + 2 * reach;
  const depth = letters.depth + 2 * reach;
  const above: WorkplaneShape = {
    ...plain,
    width,
    depth,
    size: Math.max(width, depth),
    ...(stroke ? { textStroke: stroke } : {}),
    ...(pocket.silhouette ? { textSilhouette: true } : {}),
    // The layer above is a plate: its pocket is a rectangle too, not the letters.
    ...(pocket.plate ? { textPlate: true } : {}),
  };
  return above;
}

/** The back text of a tag layer as a section in the layer's own x/z plane, for the exact body (stepExport). */
export function textBackSection(runtime: ManifoldToplevel, keep: (section: CrossSection) => CrossSection, shape: WorkplaneShape): CrossSection | null {
  return textBackInside(runtime, keep as Keep, shape).region;
}

/** Triangles with y up as a display body, its normals creased as a 2D kernel extrusion's. */
function indexedGeometry(positions: Float32Array, indices: Uint32Array): THREE.BufferGeometry {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(Array.from(indices));
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/** A region of the text's x/z plane as one closed body from the floor to `height`, extruded by the 2D kernel. */
function extrudedRegionGeometry(keep: <T extends { delete: () => void }>(item: T) => T, region: CrossSection, height: number): THREE.BufferGeometry | null {
  const solid = keep(region.extrude(Math.max(1e-3, height)));
  if (solid.status() !== "NoError" || solid.numTri() < 1) return null;
  const mesh = solid.getMesh();
  const stride = mesh.numProp;
  const positions: number[] = [];
  // Manifold's x/y plane is the text's x/z plane and its z the height: x, y and z are swapped, which turns
  // the faces over, so the triangles are written the other way round.
  for (let index = 0; index < mesh.vertProperties.length; index += stride) {
    positions.push(mesh.vertProperties[index], mesh.vertProperties[index + 2], mesh.vertProperties[index + 1]);
  }
  const indices: number[] = [];
  for (let index = 0; index + 2 < mesh.triVerts.length; index += 3) {
    indices.push(mesh.triVerts[index], mesh.triVerts[index + 2], mesh.triVerts[index + 1]);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/** Whether the kernel takes the triangles of a geometry as a closed solid. `what`: what is drawn, should the kernel break on it (noteManifoldFault). */
function geometryIsSolid(runtime: ManifoldToplevel, geometry: THREE.BufferGeometry, what?: string, rethrowFault = false): boolean {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertCount = position.count;
  const count = index ? index.count : vertCount;
  let vertProperties: Float32Array;
  let triVerts: Uint32Array;
  // Non-indexed ExtrudeGeometry repeats every vertex ~6x; exact Float32 deduplication cuts mesh.merge() work ~15x with identical topology.
  if (!index && vertCount > 0 && position.array instanceof Float32Array && !("isInterleavedBufferAttribute" in position && position.isInterleavedBufferAttribute)) {
    const src = position.array;
    const u32 = new Uint32Array(src.buffer, src.byteOffset, vertCount * 3);
    let cap = 16;
    while (cap < vertCount) cap <<= 1;
    const mask = cap - 1;
    const buckets = new Int32Array(cap).fill(-1);
    const next = new Int32Array(vertCount);
    const uniqueVerts = new Float32Array(vertCount * 3);
    const uniqueU32 = new Uint32Array(uniqueVerts.buffer);
    triVerts = new Uint32Array(vertCount);
    let uniqueCount = 0;
    for (let vertex = 0; vertex < vertCount; vertex += 1) {
      const i = vertex * 3;
      const bx = u32[i] === 0x80000000 ? 0 : u32[i];
      const by = u32[i + 1] === 0x80000000 ? 0 : u32[i + 1];
      const bz = u32[i + 2] === 0x80000000 ? 0 : u32[i + 2];
      const h = (Math.imul(bx, 73856093) ^ Math.imul(by, 19349663) ^ Math.imul(bz, 83492791)) & mask;
      let hit = buckets[h];
      while (hit !== -1) {
        const hi = hit * 3;
        if (uniqueU32[hi] === bx && uniqueU32[hi + 1] === by && uniqueU32[hi + 2] === bz) break;
        hit = next[hit];
      }
      if (hit === -1) {
        hit = uniqueCount++;
        const hi = hit * 3;
        uniqueU32[hi] = bx;
        uniqueU32[hi + 1] = by;
        uniqueU32[hi + 2] = bz;
        next[hit] = buckets[h];
        buckets[h] = hit;
      }
      triVerts[vertex] = hit;
    }
    vertProperties = uniqueVerts.subarray(0, uniqueCount * 3);
  } else {
    vertProperties = new Float32Array(vertCount * 3);
    for (let vertex = 0; vertex < vertCount; vertex += 1) {
      vertProperties[vertex * 3] = position.getX(vertex);
      vertProperties[vertex * 3 + 1] = position.getY(vertex);
      vertProperties[vertex * 3 + 2] = position.getZ(vertex);
    }
    triVerts = new Uint32Array(count);
    for (let corner = 0; corner < count; corner += 1) triVerts[corner] = index ? index.getX(corner) : corner;
  }
  try {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 0.0001 });
    mesh.merge();
    const solid = runtime.Manifold.ofMesh(mesh);
    try {
      return solid.status() === "NoError" && solid.volume() > 0;
    } finally {
      freeManifold(solid);
    }
  } catch (error) {
    noteManifoldFault(error, what);
    if (rethrowFault && isKernelMemoryFault(error)) throw error;
    return false;
  }
}

/** Whether no two of these outlines have boxes that meet: then none of them can overlap another. False for a box that is no number. */
function outlinesStandApart(outlines: [number, number][][][]): boolean {
  let numbers = true;
  const boxes = outlines.map((rings) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const ring of rings) {
      for (const [x, z] of ring) {
        if (!Number.isFinite(x + z)) numbers = false;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    return { minX, maxX, minZ, maxZ };
  });
  if (!numbers) return false;
  boxes.sort((a, b) => a.minX - b.minX);
  const gap = 1e-6;
  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index];
    for (let next = index + 1; next < boxes.length && boxes[next].minX <= box.maxX + gap; next += 1) {
      if (boxes[next].minZ <= box.maxZ + gap && box.minZ <= boxes[next].maxZ + gap) return false;
    }
  }
  return true;
}

/**
 * The text as the union of its letters, extruded by the 2D kernel: one closed body whatever the font's outlines do. Some letters
 * are drawn by outlines that touch or cross themselves - the "#" of most fonts, the "f" of Rounded - and the plain mesh built
 * from them is refused by the 3D kernel as "Not manifold" (#916). Null for a text with a bevel (the region cannot carry it),
 * for text on a circle when `onlyIfOverlapping` is set (its letters never overlap; on a curve of its own they may), when the kernel makes nothing of it,
 * and, with `onlyIfOverlapping`, when no letters overlap: strokes that cross make solids that overlap, which the kernel takes
 * but a slice of the mesh (the DXF footprint) leaves open.
 */
export function textJoinedGeometry(runtime: ManifoldToplevel, shape: WorkplaneShape, onlyIfOverlapping = false): THREE.BufferGeometry | null {
  if (shape.kind !== "text" || (onlyIfOverlapping && shape.textCurved && !shape.textPath) || (shape.bevel ?? 0) > 0 || shape.height <= 0) return null;
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const glyphs = textGlyphShapes(shape);
    if (!glyphs) return null;
    const outlines = glyphs.glyphs.map(({ glyph, map }) => {
      const sampled = glyph.extractPoints(glyphs.curveSegments);
      return [sampled.shape, ...sampled.holes]
        .map((ring) => ring.map((point) => map(point)))
        .map((ring) => ring.map((point) => [point.x, point.z] as [number, number]))
        .filter((ring) => ring.length >= 3);
    }).filter((rings) => rings.length > 0);
    if (!outlines.length) return null;
    // Outlines whose boxes stand apart share no area, which is all the union below would find out: most plain text, at every key.
    if (onlyIfOverlapping && outlinesStandApart(outlines)) return null;
    const letters = outlines.map((rings) => keep(new runtime.CrossSection(rings, "EvenOdd")));
    const joined = keep(runtime.CrossSection.union(letters));
    if (onlyIfOverlapping) {
      // Letters that only touch share an edge and no area; strokes that cross make the parts add up to more than the whole.
      const separate = letters.reduce((sum, letter) => sum + letter.area(), 0);
      if (separate - joined.area() <= 1e-4 * Math.max(joined.area(), 1e-9)) return null;
    }
    return extrudedRegionGeometry(keep, keep(joined.simplify(1e-6)), shape.height);
  } catch (error) {
    noteManifoldFault(error, plainSolidKey(shape));
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** Whether a plain text's mesh is already closed, remembered by what it is built from (not place, turn or colour). */
const plainSolidCache = new Map<string, boolean>();
const PLAIN_SOLID_CACHE_LIMIT = 256;

/** The text settings the key already names one by one. */
const PLAIN_SOLID_KEY_FIELDS = new Set(["text", "textCurved", "textRadius", "textSize", "textInward", "textFlipped", "textVertical", "textFullCircle", "textArcTight", "textPath", "textSpacing", "textKerning", "textLetterWidth", "textStretch", "textTwoLines"]);

function plainSolidKey(shape: WorkplaneShape) {
  return JSON.stringify([
    shape.text ?? "",
    shape.font ?? "Multilanguage",
    customFontRevision(shape.font),
    Boolean(shape.textCurved),
    shape.textRadius ?? 30,
    shape.textSize ?? 10,
    Boolean(shape.textInward),
    Boolean(shape.textFlipped),
    Boolean(shape.textVertical),
    Boolean(shape.textFullCircle),
    Boolean(shape.textArcTight),
    shape.textPath ?? null,
    shape.textSpacing ?? 0,
    Boolean(shape.textKerning),
    shape.textLetterWidth ?? 100,
    Boolean(shape.textStretch),
    Boolean(shape.textTwoLines),
    shape.segments ?? null,
    shape.width,
    shape.depth,
    shape.size,
    shape.height,
    // What else changes the letters' outline: every other text setting (keyring, plate, logo, stroke, …), so a setting
    // added later cannot be forgotten here.
    Object.keys(shape).filter((name) => name.startsWith("text") && !PLAIN_SOLID_KEY_FIELDS.has(name)).sort().map((name) => [name, shape[name as keyof WorkplaneShape]]),
  ]);
}

function plainTextIsSolid(runtime: ManifoldToplevel, shape: WorkplaneShape, plain: THREE.BufferGeometry): boolean {
  const key = plainSolidKey(shape);
  const known = plainSolidCache.get(key);
  if (known !== undefined) {
    plainSolidCache.delete(key);
    plainSolidCache.set(key, known);
    return known;
  }
  const solid = geometryIsSolid(runtime, plain, key);
  // No answer of a kernel that broke on the way: a fresh one is asked.
  if (loadedManifoldRuntime() !== runtime) return solid;
  plainSolidCache.set(key, solid);
  if (plainSolidCache.size > PLAIN_SOLID_CACHE_LIMIT) plainSolidCache.delete(plainSolidCache.keys().next().value!);
  return solid;
}

/**
 * The text's display geometry: the fill path when the text has a fill mode and the 2D kernel is
 * there, else the filled letters. Before the kernel has loaded the text draws plain and asks for
 * it; the viewport draws the text again once it is there (manifoldRevision in its cache key).
 */
export function textDisplayGeometry(shape: WorkplaneShape): THREE.BufferGeometry {
  const geometry = textDisplayGeometryWithoutCable(shape);
  // A name tag's cable channel (Discussion #2887) is cut along the finished layer, whichever way it was built.
  if (!shape.textCable) return geometry;
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Without the channel where the runtime cannot be requested (e.g. headless unit tests).
    }
  }
  return withTagCableChannel(runtime, shape, geometry);
}

function textDisplayGeometryWithoutCable(shape: WorkplaneShape): THREE.BufferGeometry {
  if (!textHasFill(shape) && !textHasEdge(shape)) {
    const plain = createTextGeometry(shape);
    // A text whose letters the 3D kernel refuses (the "#", #916) is built from the union of its letters instead, once the kernel is there.
    const kernel = loadedManifoldRuntime();
    if (!kernel) {
      if ((shape.bevel ?? 0) <= 0) {
        try {
          requestManifoldRuntime();
        } catch {
          // Keep the plain letters when the runtime cannot be requested (e.g. headless unit tests).
        }
      }
      return plain;
    }
    if ((shape.bevel ?? 0) > 0) return plain;
    if (manifoldFaults() > 0 && manifoldGaveUpOn(plainSolidKey(shape))) return plain;
    const plainSolid = plainTextIsSolid(kernel, shape, plain);
    if (loadedManifoldRuntime() !== kernel) return plain;
    if (shape.textCurved && !shape.textPath) {
      if (plainSolid) return plain;
      const joined = textJoinedGeometry(kernel, shape, false);
      if (!joined) return plain;
      plain.dispose();
      return joined;
    }
    const joined = textJoinedGeometry(kernel, shape, plainSolid);
    if (!joined) return plain;
    plain.dispose();
    return joined;
  }
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    requestManifoldRuntime();
    return createTextGeometry(shape);
  }
  // The edge is lofted from the letters alone: on a layer with a pocket for the layer above (#215) or text on its back
  // that would fill both in, so there the pocket and the back win and the edge is left off (Antigravity round 36).
  if (textHasEdge(shape) && !shape.textFlush?.pocket && !shape.textBack) {
    const edged = textEdgeGeometry(runtime, shape);
    if (edged) return edged;
    if (loadedManifoldRuntime() !== runtime) throw kernelBroke();
    return emptyTextGeometry(shape.height);
  }
  // The 2D kernel extrudes the region itself: its mesh is closed whatever the outline looks like, where the
  // pieces built by hand could leave gaps along letters that touch (a line round a block font, #352).
  const closed = textFillClosedResult(runtime, shape);
  if (closed.geometry) return closed.geometry;
  // A kernel that broke in textFillClosedGeometry is already dropped: tell the caller without calling textFillComponents on its dead heap.
  if (loadedManifoldRuntime() !== runtime) throw kernelBroke();
  // Only when the kernel genuinely left nothing (not on a caught error or non-NoError status) is the layer empty.
  if (closed.empty || shape.textBackFill) return emptyTextGeometry(shape.height);
  const components = textFillComponents(runtime, shape);
  if (!components) return emptyTextGeometry(shape.height);
  const pieces = components.map((component) => textFillPieceGeometry(component, shape.height));
  const merged = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces, false);
  if (pieces.length > 1) pieces.forEach((piece) => piece.dispose());
  merged.computeBoundingBox();
  return merged;
}

/** Steps the slabs of an edge are built in: about 0.08 mm each, below what a printer lays down, within these limits. */
const EDGE_STEP = 0.08;
const MIN_EDGE_STEPS = 3;
const MAX_EDGE_STEPS = 12;
/**
 * A chamfer's slabs: about 0.1 mm each up to 24 of them, so a chamfer cut into a side wall leaves ledges
 * of 0.1 mm up to 2.4 mm and of 0.21 at 5 mm, not of 0.42. Each slab adds to the build's time, which
 * grows with their number; the round keeps its 12, whose steps follow the curve more closely.
 */
const CHAMFER_SLAB_STEP = 0.1;
const MAX_CHAMFER_SLAB_STEPS = 24;

/** How large the edge is built: as set, at most what its side of a text this high takes. */
function builtEdgeSize(edge: TextEdge, height: number) {
  return Math.min(edge.size, maxTextEdgeSize(height, textEdgeSide(edge)));
}

/**
 * Marks an edge on the bottom (or both ends) to stand where it is built: where every stroke runs out
 * before the underside, nothing reaches it, and a hole or an export must not move the letters down
 * onto it, or the cut would go deeper than the view shows (editorMeshCore's bufferGeometryToMeshData).
 */
function keepEdgeHeight(geometry: THREE.BufferGeometry, edge: TextEdge) {
  if (textEdgeSide(edge) !== "top") geometry.userData.keepsItsHeight = true;
  return geometry;
}

/**
 * The letters stepped in by `inset`, each made once. Stepping in only ever takes away, so once an
 * inset leaves nothing, no deeper one is made: an offset of 40 letters costs the 2D kernel about
 * half a second however deep it goes (measured 21.11.2026, Script), and an edge larger than the
 * strokes are wide would otherwise make every one of them. Asked shallow to deep, the first empty
 * one ends the work.
 */
function insetSections(region: CrossSection, keep: Keep, arcs = 48) {
  const sections = new Map<number, CrossSection | null>([[0, region]]);
  let emptyFrom = Infinity;
  return (inset: number): CrossSection | null => {
    if (inset >= emptyFrom) return null;
    if (!sections.has(inset)) {
      const section = keep(region.offset(-inset, "Round", 2, arcs));
      if (section.area() <= 1e-9) {
        emptyFrom = inset;
        sections.set(inset, null);
      } else {
        sections.set(inset, section);
      }
    }
    return sections.get(inset) ?? null;
  };
}

/** The insets of a profile from shallow to deep, each once: the order insetSections works best in. */
const insetsShallowFirst = (profile: readonly { inset: number }[]) => [...new Set(profile.map((point) => point.inset))].sort((a, b) => a - b);

/** How far the outlines of an edged text are simplified for the STEP file, in mm: a fraction of a print line. */
const EDGE_EXPORT_TOLERANCE = 0.02;
/**
 * Points of a stepped-in outline narrower than twice this are taken off for the STEP file, in mm: where a stroke runs
 * out the outline goes out and comes back on the same line, or meets itself in one point, and the 3D kernel makes no
 * sound face of what is round it (the "M" of "Max" in Stencil with 1 mm: the word was left out of the file).
 */
const EDGE_EXPORT_HAIR = 0.002;
/** How much less far in the outline of a slab that is nothing but a hair may stand to be more than one, in mm; the first that does is taken. */
const EDGE_EXPORT_HAIR_ROOM = [0.003, 0.006, 0.012, 0.025, 0.05];
/** How far a letter's volume in the STEP file may be from the drawn one's where its edge has fewer steps there. */
const EDGE_EXPORT_VOLUME = 0.0025;
/** The steps an edge that reaches this far has in the STEP file. */
const exportEdgeSteps = (edge: TextEdge, reach: number) => Math.min(5, Math.max(2, Math.ceil(reach / (edge.kind === "chamfer" ? 0.25 : 0.18))));

/** A piece of an edged text as a closed mesh; `part` is its place among the pieces of the text's outline. */
export type TextEdgePiece = { positions: number[]; indices: number[]; part: number };

/**
 * A text with a rounded or chamfered letter edge as the STEP file gets it (stepExport): one closed mesh for each piece
 * of its outline, built like the drawn one but with fewer, longer facets, as every facet becomes a face of the file.
 * A piece whose outlines the loft cannot follow is built in steps alone, not the whole word, in fewer than drawn.
 * With `stepped` every piece is, and a step narrower than a hair is made a little wider; with `part` only that piece is built.
 * Null when nothing is left.
 */
export function textEdgeExportPieces(runtime: ManifoldToplevel, shape: WorkplaneShape, { stepped = false, part }: { stepped?: boolean; part?: number } = {}): TextEdgePiece[] | null {
  const edge = normalizeTextEdge(shape.textEdge);
  if (!edge || shape.height <= 0) return null;
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const region = textBodyRegion(runtime, keep as Keep, shape);
    if (!region) return null;
    const size = builtEdgeSize(edge, shape.height);
    const fewSteps = exportEdgeSteps(edge, size);
    const pieces: TextEdgePiece[] = [];
    for (const [index, piece] of region.decompose().map(keep).entries()) {
      if (part !== undefined && index !== part) continue;
      const simplified = keep(piece.simplify(Math.min(EDGE_EXPORT_TOLERANCE, size / 10)));
      const outline = simplified.area() > 1e-9 ? simplified : piece;
      const sectionAt = insetSections(outline, keep as Keep, 12);
      // One array per inset so identical levels across a straight wall share a reference (textEdgeLoft).
      const ringsByInset = new Map<number, { x: number; z: number }[][] | null>();
      const ringsAt = (inset: number) => {
        if (!ringsByInset.has(inset)) {
          const section = sectionAt(inset);
          ringsByInset.set(inset, section ? section.toPolygons().map((polygon) => polygon.map(([x, z]) => ({ x, z }))) : null);
        }
        return ringsByInset.get(inset) ?? null;
      };
      const skinOf = (steps: number) => {
        const profile = textEdgeProfile(edge, size, shape.height, steps);
        if (insetsShallowFirst(profile).some((inset) => !ringsAt(inset))) return null;
        return loftedTextEdge(profile.map((point) => ringsAt(point.inset)!), profile.map((point) => point.height));
      };
      const skin = stepped ? null : edge.kind === "chamfer"
        ? skinOf(1) ?? (sectionAt(size) ? skinOf(fewSteps) : null)
        : skinOf(fewSteps);
      let mesh = skin;
      if (mesh) {
        const indexed = new THREE.BufferGeometry();
        try {
          indexed.setAttribute("position", new THREE.Float32BufferAttribute(mesh.positions, 3));
          indexed.setIndex(mesh.indices);
          if (!geometryIsSolid(runtime, indexed, undefined, true)) mesh = null;
        } finally {
          indexed.dispose();
        }
      }
      mesh ??= exportEdgeSlabMesh(runtime, keep, soundEdgeSlabs(drawnEdgeSlabs(edge, size, shape.height)), edge, size, sectionAt, insetSections(piece, keep as Keep), stepped);
      // A crumb thinner than the first step of its edge: the drawn text has none there either.
      if (mesh) pieces.push({ ...mesh, part: index });
    }
    return pieces.length ? pieces : null;
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** The same piece with the corners joined that lie closer than `tolerance`: edges too short are none to the CAD kernel. Null when it is no closed mesh. */
export function joinedTextEdgePiece(runtime: ManifoldToplevel, piece: TextEdgePiece, tolerance: number): TextEdgePiece | null {
  const made: { delete: () => void }[] = [];
  try {
    const source = new runtime.Manifold(new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(piece.positions), triVerts: Uint32Array.from(piece.indices) }));
    made.push(source);
    const joined = source.simplify(tolerance);
    made.push(joined);
    const mesh = manifoldTriangles(joined);
    return mesh && { ...mesh, part: piece.part };
  } catch (error) {
    noteManifoldFault(error);
    if (isKernelMemoryFault(error)) throw error;
    return null;
  } finally {
    made.forEach(freeManifold);
  }
}

/** The letters that reach into these pieces of a text's outline (TextEdgePiece.part), in reading order; "" where they are none, as in a plate or a logo, or cannot be told (textGlyphCharacters). */
export function textEdgePieceLetters(runtime: ManifoldToplevel, shape: WorkplaneShape, parts: readonly number[]): string {
  if (manifoldGaveUpOn(shape)) return "";
  const chars = textGlyphCharacters(shape);
  const glyphs = textGlyphShapes(shape);
  const made: CrossSection[] = [];
  const keep: Keep = (section) => {
    made.push(section);
    return section;
  };
  try {
    const region = chars && glyphs && textBodyRegion(runtime, keep, shape);
    if (!region || (shape.textLogo ? chars.length > glyphs.glyphs.length : chars.length !== glyphs.glyphs.length)) return "";
    const all = region.decompose().map(keep);
    const outlines = chars.flatMap(({ char, index }, at) => {
      const { glyph, map } = glyphs.glyphs[at];
      const ring = glyph.extractPoints(glyphs.curveSegments).shape.map(map).map((point) => [point.x, point.z] as [number, number]);
      return ring.length >= 3 ? [{ char, index, outline: keep(new runtime.CrossSection([ring], "EvenOdd")) }] : [];
    });
    const found = new Map<number, string>();
    for (const part of parts) {
      // A line round the letters only touches them: then those that come within a twentieth of a millimetre.
      for (const reach of [0, 0.05]) {
        const inIt = outlines.filter(({ outline }) => keep((reach ? keep(outline.offset(reach, "Round", 2, 12)) : outline).intersect(all[part])).area() > 1e-6);
        inIt.forEach(({ index, char }) => found.set(index, char));
        if (inIt.length) break;
      }
    }
    return [...found].sort(([a], [b]) => a - b).map(([, char]) => char).join("");
  } catch (error) {
    noteManifoldFault(error, shape);
    return "";
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/**
 * The text with the edge of its letters rounded or chamfered (#225), on the top, the bottom or
 * both: one smooth skin where the outlines allow it (textEdgeLoft), else slabs. Null when the
 * letters leave nothing to stand on.
 */
export function textEdgeGeometry(runtime: ManifoldToplevel, shape: WorkplaneShape): THREE.BufferGeometry | null {
  const edge = normalizeTextEdge(shape.textEdge);
  if (!edge || shape.height <= 0) return null;
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const region = textBodyRegion(runtime, keep as Keep, shape);
    if (!region) return null;
    const size = builtEdgeSize(edge, shape.height);
    const sectionAt = insetSections(region, keep as Keep);
    // The letters stepped in, as rings: the 2D kernel makes them, so they are valid whatever the corners.
    // One array for each inset, so the full outline at both ends of a wall is the same and makes the wall.
    const ringsByInset = new Map<number, { x: number; z: number }[][] | null>();
    const ringsAt = (inset: number) => {
      if (!ringsByInset.has(inset)) {
        const section = sectionAt(inset);
        ringsByInset.set(inset, section ? section.toPolygons().map((polygon) => polygon.map(([x, z]) => ({ x, z }))) : null);
      }
      return ringsByInset.get(inset) ?? null;
    };
    const skinOf = (steps: number) => {
      const profile = textEdgeProfile(edge, size, shape.height, steps);
      if (insetsShallowFirst(profile).some((inset) => !ringsAt(inset))) return null;
      return loftedTextEdge(profile.map((point) => ringsAt(point.inset)!), profile.map((point) => point.height));
    };
    // A chamfer is one slope; a round edge a few segments, fewer for a small one: a printer lays down no finer.
    // A chamfer whose one slope would fold (a long one, a sharp inner corner) tries again in a few shorter
    // ones - not where the strokes run out before its narrow end, which no number of slopes mends.
    const roundSteps = Math.min(8, Math.max(3, Math.ceil(size / 0.12)));
    const skin = edge.kind === "chamfer"
      ? skinOf(1) ?? (sectionAt(size) ? skinOf(Math.min(8, Math.max(2, Math.ceil(size / 0.25)))) : null)
      : skinOf(roundSteps);
    if (skin) {
      const indexed = new THREE.BufferGeometry();
      try {
        indexed.setAttribute("position", new THREE.Float32BufferAttribute(skin.positions, 3));
        indexed.setIndex(skin.indices);
        if (geometryIsSolid(runtime, indexed)) {
          const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
          geometry.computeBoundingBox();
          return keepEdgeHeight(geometry, edge);
        }
      } finally {
        indexed.dispose();
      }
      if (loadedManifoldRuntime() !== runtime) return null;
    }
    const slabs = textEdgeSlabGeometry(runtime, keep, drawnEdgeSlabs(edge, size, shape.height), sectionAt);
    return slabs ? keepEdgeHeight(slabs, edge) : null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

const fillEmpty = new WeakMap<WorkplaneShape, { revision: number; value: boolean }>();

/**
 * Whether an inward text fill (Narrower or Inner line) leaves nothing of the letters.
 * False when no such fill is set or there are no glyphs to shrink; null before the 2D kernel
 * or fonts are loaded, or when the kernel faulted on the shape. Kept per shape and font revision.
 */
export function textFillIsEmpty(shape: WorkplaneShape): boolean | null {
  if (shape.kind !== "text") return false;
  const stroke = normalizeSketchStroke(shape.textStroke);
  if (!stroke || (stroke.align !== "shrink" && stroke.align !== "inside")) return false;
  if (!textFontsLoaded()) return null;
  const revision = fontChangeCount();
  const known = fillEmpty.get(shape);
  if (known && known.revision === revision) return known.value;
  const runtime = loadedManifoldRuntime();
  if (!runtime || manifoldGaveUpOn(shape)) return null;
  if (!textGlyphShapes(shape)) {
    fillEmpty.set(shape, { revision, value: false });
    return false;
  }
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const region = textRegion(runtime, keep as Keep, shape);
    const empty = !region || region.area() <= 1e-9;
    fillEmpty.set(shape, { revision, value: empty });
    return empty;
  } catch (error) {
    if (!noteManifoldFault(error, shape)) throw error;
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

const footFloats = new WeakMap<WorkplaneShape, { revision: number; value: boolean }>();

/**
 * Whether a piece of the letters is thinner everywhere than twice its edge on the bottom, so that
 * it starts above the underside and would be printed in the air - for a text standing on the bed;
 * a text cut out of a body just cuts shallower there, as a V-shaped bit does. False for an edge on
 * the top, null before the kernel or fonts are there. Kept per shape and font revision.
 */
export function textEdgeFootFloats(shape: WorkplaneShape): boolean | null {
  const edge = normalizeTextEdge(shape.textEdge);
  if (!edge || textEdgeSide(edge) === "top" || !textHasEdge(shape) || shape.height <= 0) return false;
  if (!textFontsLoaded()) return null;
  const revision = fontChangeCount();
  const known = footFloats.get(shape);
  if (known && known.revision === revision) return known.value;
  const runtime = loadedManifoldRuntime();
  if (!runtime || manifoldGaveUpOn(shape)) return null;
  const made: { delete: () => void }[] = [];
  const keep = <T extends { delete: () => void }>(item: T): T => {
    made.push(item);
    return item;
  };
  try {
    const region = textBodyRegion(runtime, keep as Keep, shape);
    const size = builtEdgeSize(edge, shape.height);
    const floats = Boolean(region) && region!.decompose().map(keep).some((piece) => keep(piece.offset(-size, "Round", 2, 48)).area() <= 1e-9);
    footFloats.set(shape, { revision, value: floats });
    return floats;
  } catch (error) {
    // Asked for while the properties are drawn: a kernel that broke is no answer, and no reason to take the page down.
    if (!noteManifoldFault(error, shape)) throw error;
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}

/** One slab of an edge built in steps: the outline stepped in by `inset` from one height to the next; `end` tells the edge it belongs to, 0 is the straight wall. */
type EdgeSlab = { from: number; to: number; inset: number; end: -1 | 0 | 1 };

/** The slabs an edge is drawn in, from the underside up: one between each two heights of its profile (textEdgeProfile), stepped in by the more of the two. */
function drawnEdgeSlabs(edge: TextEdge, size: number, height: number): EdgeSlab[] {
  const steps = edge.kind === "chamfer"
    ? Math.min(MAX_CHAMFER_SLAB_STEPS, Math.max(MIN_EDGE_STEPS, Math.ceil(size / CHAMFER_SLAB_STEP)))
    : Math.min(MAX_EDGE_STEPS, Math.max(MIN_EDGE_STEPS, Math.ceil(size / EDGE_STEP)));
  const profile = textEdgeProfile(edge, size, height, steps);
  return profile.slice(1).flatMap((to, index) => {
    const from = profile[index];
    return to.height - from.height <= 1e-6 ? [] : [{ from: from.height, to: to.height, inset: Math.max(from.inset, to.inset), end: Math.sign(to.inset - from.inset) as -1 | 0 | 1 }];
  });
}

/**
 * The same slabs as the 3D kernel joins them without a fault. Heights it adds and subtracts without rounding, so that
 * one slab ends exactly where the next begins: a gap in the last digit left a letter in two bodies, one on top of the
 * other. And one slab where two edges meet without a wall between them: from two of one outline the kernel lost most
 * of a letter.
 */
function soundEdgeSlabs(slabs: EdgeSlab[]): EdgeSlab[] {
  const exactly = (y: number) => Math.round(y * 2 ** 40) / 2 ** 40;
  const out: EdgeSlab[] = [];
  for (const { from, to, inset, end } of slabs) {
    const last = out[out.length - 1];
    if (last && last.inset === inset) out[out.length - 1] = { ...last, to: exactly(to), end: 0 };
    else out.push({ from: exactly(from), to: exactly(to), inset, end });
  }
  return out;
}

/**
 * The slabs of an edge for the STEP file, built: several of the drawn ones become one, as every slab makes a face of
 * each stretch of the outline (a word with an edge on both ends came to 25 to 90 MB). Three things stay as drawn: the
 * straight wall, how high and how low the letters reach (`drawnAt`, as the simplified outline of a dot or a serif can
 * run out a step sooner or later), and the outline at the narrow end. Every other slab stands in as far as it takes for
 * the letters to keep their volume; where that does not come out to EDGE_EXPORT_VOLUME, more slabs are made, up to the
 * drawn ones. A slab that is nothing but a hair (EDGE_EXPORT_HAIR) is made a few hundredths of a millimetre wider with
 * `widenHairs`: the letter closes where it did not, and is as high as drawn.
 */
function exportEdgeSlabMesh(runtime: ManifoldToplevel, keep: <T extends { delete: () => void }>(item: T) => T, drawn: EdgeSlab[], edge: TextEdge, size: number, simplifiedAt: (inset: number) => CrossSection | null, drawnAt: (inset: number) => CrossSection | null, widenHairs: boolean) {
  const insets = insetsShallowFirst(drawn);
  insets.forEach(simplifiedAt);
  // The steps the letter has: those of the simplified outline, and at its end as many as are drawn.
  let reached = insets.filter((inset) => simplifiedAt(inset)).length;
  while (reached > 0 && !drawnAt(insets[reached - 1])) reached -= 1;
  while (reached < insets.length && drawnAt(insets[reached])) reached += 1;
  if (!reached) return null;
  const widest = insets[0];
  // The last simplifying joins points that fell together.
  const withoutHairs = (section: CrossSection) => {
    const hairless = keep(keep(keep(section.offset(-EDGE_EXPORT_HAIR, "Miter", 10)).offset(EDGE_EXPORT_HAIR, "Miter", 10)).simplify(1e-4));
    return hairless.area() > 1e-9 ? hairless : null;
  };
  const widerAt = new Map<number, CrossSection | null>();
  const widened = (inset: number) => {
    if (widerAt.has(inset)) return widerAt.get(inset) ?? null;
    let wider: CrossSection | null = null;
    // Not as far as the step below it, or it would stand out past that one.
    const below = Math.max(...insets.filter((other) => other < inset));
    for (const room of EDGE_EXPORT_HAIR_ROOM) {
      const section = inset - room > below ? simplifiedAt(inset - room) : null;
      wider = section && withoutHairs(section);
      if (wider) break;
    }
    widerAt.set(inset, wider);
    return wider;
  };
  const sectionAt = (inset: number) => (inset > insets[reached - 1] ? null : simplifiedAt(inset) ?? drawnAt(inset));
  const area = (inset: number) => sectionAt(inset)?.area() ?? 0;
  const standing = drawn.filter((slab) => area(slab.inset) > 0);
  const volume = standing.reduce((sum, slab) => sum + area(slab.inset) * (slab.to - slab.from), 0);
  /**
   * The outlines without hairs, and with `plain` without the points a curve does not need: stepping in leaves both. The
   * widest one, which gives the letters their size, stays as it is: a very sharp corner would end short.
   */
  const outlines = (plain: boolean) => {
    const made = new Map<number, CrossSection | null>();
    return (inset: number) => {
      if (!made.has(inset)) {
        const section = sectionAt(inset);
        if (!section || inset <= widest) made.set(inset, section);
        else made.set(inset, withoutHairs(plain ? keep(section.simplify(Math.min(EDGE_EXPORT_TOLERANCE / 2, inset / 3))) : section) ?? (widenHairs ? widened(inset) : null) ?? section);
      }
      return made.get(inset) ?? null;
    };
  };
  const plainAt = outlines(true);
  const wall = standing.filter((slab) => slab.end === 0);
  // Each end's slabs from the wall outwards. With no wall the first is the letters' full width and stays as it is.
  const ends = ([-1, 1] as const).map((end) => {
    const slabs = standing.filter((slab) => slab.end === end);
    return end < 0 ? slabs.reverse() : slabs;
  });
  const merged = (slabs: EdgeSlab[], count: number): EdgeSlab[] => {
    const first = wall.length ? 0 : 1;
    const rest = slabs.slice(first);
    if (rest.length <= count) return slabs;
    const groups: EdgeSlab[] = [];
    // What the groups further out have less (or more) than the drawn slabs, made up for by the next one in.
    let owed = 0;
    for (let group = count - 1; group >= 0; group -= 1) {
      const own = rest.slice(Math.round((group * rest.length) / count), Math.round(((group + 1) * rest.length) / count));
      const height = own.reduce((sum, slab) => sum + slab.to - slab.from, 0);
      const wanted = own.reduce((sum, slab) => sum + area(slab.inset) * (slab.to - slab.from), owed);
      const inset = group === count - 1 ? own[own.length - 1].inset : insetOfArea(own.map((slab) => slab.inset), wanted / height, area);
      owed = wanted - (plainAt(inset)?.area() ?? 0) * height;
      groups.unshift({ from: Math.min(...own.map((slab) => slab.from)), to: Math.max(...own.map((slab) => slab.to)), inset, end: own[0].end });
    }
    return [...slabs.slice(0, first), ...groups];
  };
  /** The body of these slabs, or null where it is not the letters': a hair can cost the 3D kernel most of a letter, too. */
  const built = (slabs: EdgeSlab[], outlineAt: (inset: number) => CrossSection | null) => {
    const holds = slabs.reduce((sum, slab) => sum + (outlineAt(slab.inset)?.area() ?? 0) * (slab.to - slab.from), 0);
    if (Math.abs(holds - volume) > volume * EDGE_EXPORT_VOLUME) return null;
    const mesh = textEdgeSlabMesh(runtime, keep, slabs, outlineAt);
    return mesh && Math.abs(triangleVolume(mesh) - holds) <= holds * 1e-3 ? mesh : null;
  };
  const longest = Math.max(...ends.map((slabs) => slabs.length));
  // As many steps as a smooth edge of this height has in the file, where the letters run out before its end as well.
  const drawnSteps = Math.max(...[-1, 1].map((end) => drawn.filter((slab) => slab.end === end).length));
  for (let count = exportEdgeSteps(edge, (size * longest) / drawnSteps); count < longest; count += 1) {
    const [bottom, top] = ends.map((slabs) => merged(slabs, count));
    const mesh = built([...[...bottom].reverse(), ...wall, ...top], plainAt);
    if (mesh) return mesh;
  }
  return built(standing, plainAt) ?? built(standing, outlines(false)) ?? textEdgeSlabMesh(runtime, keep, standing, sectionAt);
}

/** The inset between the first and the last of `insets` where the letters have `wanted` area, read off between the known ones and to a thousandth of a millimetre. */
function insetOfArea(insets: number[], wanted: number, area: (inset: number) => number) {
  for (let index = 0; index < insets.length; index += 1) {
    const here = area(insets[index]);
    if (here > wanted) continue;
    if (index === 0) return insets[0];
    const before = area(insets[index - 1]);
    return Math.round((insets[index - 1] + ((before - wanted) / (before - here)) * (insets[index] - insets[index - 1])) * 1000) / 1000;
  }
  return insets[insets.length - 1];
}

/**
 * The same edge built as slabs, which always stand: one slab between each two heights of the
 * outline's profile (drawnEdgeSlabs), each the outline stepped in by the more it stands in at
 * either end, so the steps lie inside the true edge and its narrow end is exactly as far in as
 * asked. The slabs are one union, so the mesh has no faces inside and no gaps. Where the letters
 * are thinner than twice the edge the slabs run out and the edge simply ends in a narrower top,
 * or on the bottom a narrower foot that starts above the underside. Takes the stepped-in outlines
 * the skin already made (`sectionAt`) and leaves what it makes to `keep`, which deletes them.
 * Null when the letters leave nothing to stand on.
 */
function textEdgeSlabMesh(
  runtime: ManifoldToplevel,
  keep: <T extends { delete: () => void }>(item: T) => T,
  steps: readonly EdgeSlab[],
  sectionAt: (inset: number) => CrossSection | null,
): { positions: number[]; indices: number[] } | null {
  // The slabs are made standing on the plane with the outline's z as y, then turned up: a
  // quarter turn about x takes (x, y, z) to (x, -z, y), so a slab from height a to b is placed from -b to -a.
  const slab = (footprint: CrossSection, from: number, to: number) => keep(keep(runtime.Manifold.extrude(footprint, to - from)).translate([0, 0, -to]));
  // Shallow to deep first, so the first inset that leaves nothing spares every deeper one.
  insetsShallowFirst(steps).forEach(sectionAt);
  const slabs: InstanceType<ManifoldToplevel["Manifold"]>[] = [];
  for (const { from, to, inset } of steps) {
    const footprint = sectionAt(inset);
    if (footprint) slabs.push(slab(footprint, from, to));
  }
  if (!slabs.length) return null;
  return manifoldTriangles(keep(keep(runtime.Manifold.union(slabs)).rotate([90, 0, 0])));
}

/** The volume within a closed mesh. */
function triangleVolume({ positions: p, indices }: { positions: number[]; indices: number[] }) {
  let volume = 0;
  for (let at = 0; at + 2 < indices.length; at += 3) {
    const [a, b, c] = [indices[at] * 3, indices[at + 1] * 3, indices[at + 2] * 3];
    volume += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return volume;
}

/** The triangles of a body of the 3D kernel, or null when it is empty. */
function manifoldTriangles(body: InstanceType<ManifoldToplevel["Manifold"]>): { positions: number[]; indices: number[] } | null {
  const mesh = body.getMesh();
  if (mesh.triVerts.length < 9) return null;
  const positions: number[] = [];
  for (let offset = 0; offset + 2 < mesh.vertProperties.length; offset += mesh.numProp) {
    positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
  }
  return { positions, indices: Array.from(mesh.triVerts) };
}

function textEdgeSlabGeometry(...args: Parameters<typeof textEdgeSlabMesh>): THREE.BufferGeometry | null {
  const mesh = textEdgeSlabMesh(...args);
  if (!mesh) return null;
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(mesh.positions, 3));
  indexed.setIndex(mesh.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(12));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
