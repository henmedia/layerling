import * as THREE from "three";
import type { CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import { MIN_TEXT_RADIUS } from "@/lib/letterSizeLimits";
import { glyphPathToLoop } from "@/lib/panelScaleText";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";
import { fontChangeCount, textFont, textFontsLoaded } from "@/lib/textFonts";
import { curvedTextLayout } from "@/lib/textGeometry";
import type { TyreGlyph, TyreTextBand } from "@/lib/modelWheelPlan";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The writing on a tyre's sidewall (modelWheelPlan.ts, Discussion #2875): the letters of the built-in "Multilanguage" face
 * set on a circle by the Text shape's own curved layout (textGeometry.ts). Their curves are drawn in short straight
 * pieces: a letter's walls are then planes, which the exact kernel cuts with the sidewall at once, where a curved wall
 * took it half a second a letter. The mesh and the exact body both take the outlines from here, so the letters are the
 * same in both.
 *
 * The outlines lie in the tyre's face as seen from its outer side (x to the right, the letters' tops away from the
 * axle). The second line of that side and the lines of the inner side are the same letters turned (modelWheelPlan.ts).
 */

const FONT = "Multilanguage";
const MEASURE_SIZE = 100;

let capitalAt = -1;
let capital = 0;
const cache = new Map<string, TyreGlyph[]>();

registerSessionCacheCleanup(() => {
  cache.clear();
  capitalAt = -1;
});

/** How high a capital of the face is at the size it is measured at. */
function capitalHeight() {
  if (capitalAt === fontChangeCount() && capital > 0) return capital;
  let top = 0;
  for (const outline of textFont(FONT).generateShapes("H", MEASURE_SIZE)) for (const point of outline.getPoints()) top = Math.max(top, point.y);
  capital = top > 0 ? top : MEASURE_SIZE * 0.7;
  capitalAt = fontChangeCount();
  return capital;
}

/** The letters of one line of a sidewall's writing, for the tyre's outer side: none until the fonts have loaded. */
export function tyreTextGlyphs(band: TyreTextBand | null): TyreGlyph[] {
  if (!band || !band.text.trim() || !textFontsLoaded()) return [];
  const key = `${fontChangeCount()}|${band.text}|${band.radius.toFixed(4)}|${band.size.toFixed(4)}`;
  const kept = cache.get(key);
  if (kept) return kept;
  // The curved layout takes no circle under 5 mm: a smaller tyre is set at a larger size and brought down again.
  const grow = Math.max(1, (MIN_TEXT_RADIUS * 1.01) / band.radius);
  const size = ((band.size * grow) / capitalHeight()) * MEASURE_SIZE;
  const line = { kind: "text", text: band.text, font: FONT, textCurved: true, textKerning: true, textRadius: band.radius * grow, textSize: size, height: 1 } as unknown as WorkplaneShape;
  const { options, glyphs: placed } = curvedTextLayout(line);
  const out: TyreGlyph[] = [];
  for (const { char, matrix } of placed) {
    const map = (point: THREE.Vector2) => {
      const at = new THREE.Vector3(point.x, point.y, 0).applyMatrix4(matrix);
      return { x: at.x / grow, z: at.z / grow };
    };
    for (const glyph of options.font.generateShapes(char, options.size)) {
      const outer = glyphPathToLoop(glyph, map);
      const holes = glyph.holes.map((hole) => glyphPathToLoop(hole, map));
      if (outer && holes.every((hole): hole is CadModifierProfileLoop => hole !== null)) out.push([outer, ...holes].map(straightLoop));
    }
  }
  if (cache.size > 64) cache.clear();
  cache.set(key, out);
  return out;
}

/** How far a straight piece may lie off the curve of a letter it stands for, in millimetres. */
const CURVE_ERROR = 0.02;

/** A loop with every curve drawn in straight pieces: as few as keep within that error, so small letters stay light. */
function straightLoop(loop: CadModifierProfileLoop): CadModifierProfileLoop {
  const segments: CadModifierProfileLoop["segments"] = [];
  let from = { x: loop.x, z: loop.z };
  for (const segment of loop.segments) {
    if (segment.kind === "bezier") {
      const points = [from, ...segment.controls, { x: segment.x, z: segment.z }];
      // A curve bends by its second differences; one chord lies off it by about an eighth of them, and n chords by that over n squared.
      let bend = 0;
      for (let index = 1; index + 1 < points.length; index += 1) bend = Math.max(bend, Math.hypot(points[index - 1].x - 2 * points[index].x + points[index + 1].x, points[index - 1].z - 2 * points[index].z + points[index + 1].z));
      const pieces = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(((points.length - 1) * bend) / (8 * CURVE_ERROR)))));
      for (let step = 1; step < pieces; step += 1) {
        const t = step / pieces;
        let level = points;
        while (level.length > 1) level = level.slice(1).map((point, index) => ({ x: level[index].x + (point.x - level[index].x) * t, z: level[index].z + (point.z - level[index].z) * t }));
        segments.push({ kind: "line", x: level[0].x, z: level[0].z });
      }
    }
    segments.push({ kind: "line", x: segment.x, z: segment.z });
    from = { x: segment.x, z: segment.z };
  }
  // Pieces with no length, where a curve began and ended in one point, would leave the kernel an edge it cannot build.
  const kept = segments.filter((segment, index) => {
    const before = index === 0 ? { x: loop.x, z: loop.z } : segments[index - 1];
    return Math.hypot(segment.x - before.x, segment.z - before.z) > 1e-7;
  });
  return { x: loop.x, z: loop.z, segments: kept };
}
