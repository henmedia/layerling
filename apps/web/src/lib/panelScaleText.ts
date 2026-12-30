import * as THREE from "three";
import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import {
  DEFAULT_PANEL_SCALE_HEIGHT,
  estimatePanelScaleLabelBox,
  panelScaleLayout,
  type PanelScaleFields,
  type PanelScaleLabel,
  type PanelScaleLayout,
} from "@/lib/panelScale";
import { fontChangeCount, textFont, textFontsLoaded } from "@/lib/textFonts";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";
import { straightTextShapes } from "@/lib/textGeometry";

/**
 * Font outlines for panel scale numbers (panelScale.ts).
 *
 * Uses Layerling's built-in "Multilanguage" typeface (helvetiker_bold) on the main thread, scaled so
 * capital/digit height equals `panelScaleTextSize`. Both the display mesh (panelScaleGeometry.ts) and
 * the exact OCCT B-Rep solid (cadProfileExtrusion.ts -> panelScaleSolid.ts) take their glyph outlines
 * from here so curves, bounds and positions match exactly.
 */

export const PANEL_SCALE_FONT = "Multilanguage";
const LAYOUT_SIZE = 100;
const CURVE_SEGMENTS = 8;

type MeasuredGlyphs = {
  shapes: THREE.Shape[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  capital: number;
};

let cacheRevision = -1;
const measuredCache = new Map<string, MeasuredGlyphs>();
let cachedCapital = 0;

registerSessionCacheCleanup(() => {
  measuredCache.clear();
  cachedCapital = 0;
  cacheRevision = -1;
});

function ensureCacheFresh() {
  const rev = fontChangeCount();
  if (rev !== cacheRevision) {
    measuredCache.clear();
    cachedCapital = 0;
    cacheRevision = rev;
  }
}

function capitalHeight(): number {
  ensureCacheFresh();
  if (cachedCapital > 0) return cachedCapital;
  const loaded = textFont(PANEL_SCALE_FONT);
  let cap = 0;
  for (const glyph of loaded.generateShapes("0", LAYOUT_SIZE)) {
    for (const p of glyph.extractPoints(CURVE_SEGMENTS).shape) cap = Math.max(cap, p.y);
  }
  if (!(cap > 0)) {
    for (const glyph of loaded.generateShapes("H", LAYOUT_SIZE)) {
      for (const p of glyph.extractPoints(1).shape) cap = Math.max(cap, p.y);
    }
  }
  cachedCapital = cap > 0 ? cap : LAYOUT_SIZE * 0.72;
  return cachedCapital;
}

function measuredText(text: string): MeasuredGlyphs {
  ensureCacheFresh();
  const hit = measuredCache.get(text);
  if (hit) return hit;
  const shapes = straightTextShapes({ text, font: PANEL_SCALE_FONT, textKerning: true }, LAYOUT_SIZE);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const shape of shapes) {
    const sampled = shape.extractPoints(CURVE_SEGMENTS);
    for (const ring of [sampled.shape, ...sampled.holes]) {
      for (const p of ring) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 0;
    minY = 0;
    maxY = 0;
  }
  const entry: MeasuredGlyphs = { shapes, minX, maxX, minY, maxY, capital: capitalHeight() };
  if (measuredCache.size > 256) measuredCache.clear();
  measuredCache.set(text, entry);
  return entry;
}

/** Measures the exact upright bounding box of a scale label in mm, falling back to estimates before fonts load. */
export function measurePanelScaleLabel(text: string, textSize: number): { width: number; height: number } {
  if (!textFontsLoaded() || !text) return estimatePanelScaleLabelBox(text, textSize);
  const m = measuredText(text);
  const scale = textSize / m.capital;
  const width = (m.maxX - m.minX) * scale;
  const height = (m.maxY - m.minY) * scale;
  if (!(width > 0 && height > 0)) return estimatePanelScaleLabelBox(text, textSize);
  return { width, height };
}

/** Layout with exact font measurements when fonts are loaded, or fallback estimates otherwise. */
export function panelScaleResolvedLayout(fields: PanelScaleFields, height = DEFAULT_PANEL_SCALE_HEIGHT): PanelScaleLayout {
  return panelScaleLayout(fields, height, textFontsLoaded() ? measurePanelScaleLabel : estimatePanelScaleLabelBox);
}

/** Natural size with exact font measurements when fonts are loaded. */
export function panelScaleResolvedSize(fields: PanelScaleFields, height = DEFAULT_PANEL_SCALE_HEIGHT) {
  const layout = panelScaleResolvedLayout(fields, height);
  return { width: layout.width, depth: layout.depth, height: layout.height };
}

export type MappedPanelScaleGlyph = {
  glyph: THREE.Shape;
  map: (point: THREE.Vector2) => { x: number; z: number };
};

/**
 * Every glyph of every label in `layout` paired with its upright XZ coordinate map.
 * Font +X maps to +X (right) and font +Y maps to -Z (up on the workplane), so numbers read upright and unmirrored.
 */
export function panelScaleGlyphShapes(layout: PanelScaleLayout): MappedPanelScaleGlyph[] {
  if (!textFontsLoaded() || layout.labels.length === 0) return [];
  const textSize = layout.settings.panelScaleTextSize;
  const out: MappedPanelScaleGlyph[] = [];
  for (const label of layout.labels) {
    const m = measuredText(label.text);
    const dx = m.maxX - m.minX;
    const dy = m.maxY - m.minY;
    if (!(dx > 0 && dy > 0) || m.shapes.length === 0) continue;
    const scale = textSize / m.capital;
    const midX = (m.minX + m.maxX) / 2;
    const midY = (m.minY + m.maxY) / 2;
    const map = (point: THREE.Vector2) => ({
      x: label.cx + (point.x - midX) * scale,
      z: label.cz - (point.y - midY) * scale,
    });
    for (const glyph of m.shapes) {
      out.push({ glyph, map });
    }
  }
  return out;
}

type GlyphPath = THREE.Shape | THREE.Path;

/** A glyph's outline, or one of its holes, as an exact loop of lines and Bezier curves through `map`; null for a curve it does not know. */
export function glyphPathToLoop(path: GlyphPath, map: (p: THREE.Vector2) => { x: number; z: number }): CadModifierProfileLoop | null {
  const segments: CadModifierProfileSegment[] = [];
  let start: { x: number; z: number } | null = null;
  let current: { x: number; z: number } | null = null;
  const same = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) <= 1e-9;
  const lineTo = (point: { x: number; z: number }) => {
    if (current && same(current, point)) return;
    segments.push({ kind: "line", ...point });
    current = point;
  };
  for (const curve of path.curves) {
    let points: THREE.Vector2[];
    if (curve instanceof THREE.LineCurve) points = [curve.v1, curve.v2];
    else if (curve instanceof THREE.QuadraticBezierCurve) points = [curve.v0, curve.v1, curve.v2];
    else if (curve instanceof THREE.CubicBezierCurve) points = [curve.v0, curve.v1, curve.v2, curve.v3];
    else return null;
    const mapped = points.map(map);
    if (!start || !current) {
      start = mapped[0];
      current = mapped[0];
    } else if (!same(current, mapped[0])) {
      lineTo(mapped[0]);
    }
    const end = mapped[mapped.length - 1];
    const controls = mapped.slice(1, -1);
    if (controls.length === 0) {
      lineTo(end);
    } else if (!(same(current, end) && controls.every((c) => same(current!, c)))) {
      segments.push({ kind: "bezier", ...end, controls });
      current = end;
    }
  }
  if (!start || !current) return null;
  if (!same(current, start)) lineTo(start);
  const last = segments[segments.length - 1];
  if (last) Object.assign(last, start);
  return segments.length >= 2 ? { ...start, segments } : null;
}

/** Exact Bezier/line profile loops ([outer, ...holes]) for every glyph of every label in `layout`. */
export function panelScaleGlyphLoops(layout: PanelScaleLayout): CadModifierProfileLoop[][] {
  const result: CadModifierProfileLoop[][] = [];
  for (const { glyph, map } of panelScaleGlyphShapes(layout)) {
    const outer = glyphPathToLoop(glyph, map);
    if (!outer) continue;
    const holes: CadModifierProfileLoop[] = [];
    let ok = true;
    for (const hole of glyph.holes) {
      const holeLoop = glyphPathToLoop(hole, map);
      if (!holeLoop) {
        ok = false;
        break;
      }
      holes.push(holeLoop);
    }
    if (ok) result.push([outer, ...holes]);
  }
  return result;
}

export function panelScaleLabelCount(labels: readonly PanelScaleLabel[]): number {
  return labels.length;
}
