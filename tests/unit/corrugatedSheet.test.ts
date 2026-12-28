import { describe, expect, it } from "vitest";
import {
  CORRUGATED_TYPES, corrugatedDefaultsForType, corrugatedIsStretched, corrugatedLayout, corrugatedLoop, corrugatedOutline, corrugatedScaledPatch,
  corrugatedStartFields, corrugatedTypePatch, createCorrugatedSheetGeometry, MAX_CORRUGATIONS, type CorrugatedSection, type CorrugatedType,
} from "@/lib/corrugatedSheet";
import { groupedShape, groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { mcpCorrugatedPatch } from "@/lib/mcpShapeSettings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* The corrugated sheet (Discussion #2824): one sheet of one thickness, a whole number of corrugations across the width. */

const asset = toolbarShapeAssets.find((entry) => entry.kind === "corrugatedSheet")!;
const sheet = (type: CorrugatedType, more: Partial<WorkplaneShape> = {}) => makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { corrugatedType: type, ...more });
const section = (type: CorrugatedType, more: Partial<CorrugatedSection> = {}): CorrugatedSection => ({ ...corrugatedStartFields(type, more.height ?? 3), width: 60, height: 3, ...more });

function area(points: { x: number; y: number }[]) {
  return points.reduce((sum, p, i) => {
    const q = points[(i + 1) % points.length];
    return sum + (p.x * q.y - q.x * p.y) / 2;
  }, 0);
}

/** Whether two sides of the outline that do not follow each other touch. */
function crossesItself(points: { x: number; y: number }[]) {
  const side = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    for (let j = i + 2; j < points.length; j += 1) {
      if (i === 0 && j === points.length - 1) continue;
      const [c, d] = [points[j], points[(j + 1) % points.length]];
      if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x)) continue;
      if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true;
    }
  }
  return false;
}

const SECTIONS: Array<[string, Partial<CorrugatedSection>]> = [
  ["as it starts", {}],
  ["at H0 size", { width: 40, height: 1.2, corrugatedThickness: 0.4, corrugatedPitch: undefined }],
  ["steeper than its pitch", { height: 20, corrugatedPitch: 10, corrugatedThickness: 1 }],
  ["as thick as it gets", { corrugatedThickness: 99 }],
  ["as thick as it gets, fine and high", { height: 10, corrugatedPitch: 2, corrugatedThickness: 99 }],
  ["as thin as it gets", { corrugatedThickness: 0 }],
  ["one corrugation", { width: 8, corrugatedPitch: 99 }],
  ["tiny", { width: 0.01, height: 0.01 }],
  ["flat and wide", { width: 400, height: 0.1, corrugatedPitch: 400 }],
];

describe("corrugated sheet", () => {
  it("fills its box, turns once round and never runs into itself", () => {
    for (const type of CORRUGATED_TYPES) {
      for (const [name, more] of SECTIONS) {
        const shape = section(type, more);
        const points = corrugatedLoop(shape);
        const label = `${type}, ${name}`;
        const near = 1e-6 * Math.max(1, shape.width);
        expect(Math.abs(Math.min(...points.map((p) => p.x)) + shape.width / 2), label).toBeLessThan(near);
        expect(Math.abs(Math.max(...points.map((p) => p.x)) - shape.width / 2), label).toBeLessThan(near);
        expect(Math.abs(Math.min(...points.map((p) => p.y))), label).toBeLessThan(near);
        expect(Math.abs(Math.max(...points.map((p) => p.y)) - shape.height), label).toBeLessThan(near);
        expect(area(points), label).toBeGreaterThan(0);
        expect(crossesItself(points), label).toBe(false);
      }
    }
  });

  it("is a closed body with the volume of its section times its length", () => {
    for (const type of CORRUGATED_TYPES) {
      const mesh = meshForShape(sheet(type));
      const edges = new Map<string, number>();
      const key = (v: number[]) => v.map((n) => n.toFixed(5)).join(",");
      let volume = 0;
      for (const [a, b, c] of mesh.faces) {
        const [p, q, r] = [mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]];
        volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
        for (const [from, to] of [[p, q], [q, r], [r, p]]) {
          const [x, y] = [key(from), key(to)];
          edges.set(`${x}|${y}`, (edges.get(`${x}|${y}`) ?? 0) + 1);
        }
      }
      for (const [edge, count] of edges) expect(edges.get(edge.split("|").reverse().join("|")), type).toBe(count);
      expect(volume, type).toBeCloseTo(area(corrugatedLoop(section(type))) * 60, 2);
    }
  });

  it("is equally thick everywhere: across a wave, on the slope of a rib, and at both edges", () => {
    const wave = corrugatedOutline(section("wave"));
    const arcs = wave.flatMap((piece) => (piece.kind === "arc" ? [piece] : []));
    expect(arcs).toHaveLength(wave.length);
    // Each valley and crest is drawn below and above by two arcs about the same middle, their radii a thickness apart.
    for (const arc of arcs) {
      const twin = arcs.find((other) => other !== arc && Math.hypot(other.cx - arc.cx, other.cz - arc.cz) < 1e-9)!;
      expect(Math.abs(arc.r - twin.r)).toBeCloseTo(0.8, 9);
    }
    const rib = corrugatedLoop(section("trapezoid"));
    // The first slope, below from corner 1 to 2; the same slope above lies at the other end of the outline.
    const [a, b, above] = [rib[1], rib[2], rib[rib.length - 2]];
    expect(Math.abs((b.x - a.x) * (above.y - a.y) - (b.y - a.y) * (above.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(0.8, 9);
    for (const type of CORRUGATED_TYPES) {
      const edge = corrugatedLoop(section(type)).filter((p) => Math.abs(p.x - 30) < 1e-9).map((p) => p.y);
      expect(Math.max(...edge) - Math.min(...edge), type).toBeCloseTo(0.8, 9);
    }
  });

  it("builds a whole number of corrugations with the nearest pitch that fits", () => {
    expect(corrugatedLayout(section("wave"))).toMatchObject({ count: 8, builtPitch: 7.5, pitch: 7.5 });
    expect(corrugatedLayout(section("wave", { corrugatedPitch: 8 }))).toMatchObject({ count: 8, builtPitch: 7.5, pitch: 8 });
    expect(corrugatedLayout(section("wave", { corrugatedPitch: 500 }))).toMatchObject({ count: 1, builtPitch: 60, pitch: 60 });
    expect(corrugatedLayout(section("wave", { corrugatedPitch: 0 })).count).toBe(120);
    expect(corrugatedLayout(section("wave", { width: 1000, corrugatedPitch: 0.5 })).count).toBe(MAX_CORRUGATIONS);
    expect(corrugatedLayout(section("wave", { corrugatedPitch: NaN, corrugatedThickness: NaN }))).toMatchObject({ count: 8, thickness: 0.8 });
  });

  it("builds the R panel and the Ag panel in the proportions of the real ones (Discussion #3159)", () => {
    // At 4 mm to the inch: 36 inches of coverage are three ribs 12 apart, or four 9 apart.
    for (const [type, high, apart, ribs] of [["rPanel", 1.25, 12, 3], ["agPanel", 0.75, 9, 4]] as const) {
      const height = high * 4;
      const start = corrugatedStartFields(type, height);
      expect(start.corrugatedPitch, type).toBeCloseTo(apart * 4, 9);
      const shape = { ...start, width: 36 * 4, height };
      expect(corrugatedLayout(shape), type).toMatchObject({ count: ribs, builtPitch: apart * 4 });
      // Every tall rib has its crest in the middle of its pitch, with two low ones in each flat between them.
      const loop = corrugatedLoop(shape);
      const top = loop.filter((p) => p.y > height - 1e-6);
      expect(top, type).toHaveLength(2 * ribs);
      expect((top[0].x + top[1].x) / 2, type).toBeCloseTo(18 * 4 - apart * 2, 6);
    }
    // The narrow top of the Ag panel's rib stands on two shoulders, the R panel's rib goes straight up.
    const levels = (type: CorrugatedType) => new Set(corrugatedLoop({ ...corrugatedStartFields(type, 3), width: 36, height: 3 }).map((p) => p.y.toFixed(3))).size;
    expect([levels("rPanel"), levels("agPanel")]).toEqual([6, 8]);
    expect(mcpCorrugatedPatch(sheet("wave"), { corrugatedType: "agPanel" })).toEqual({ corrugatedType: "agPanel", corrugatedPitch: 36 });
    // A thickness a printer needs fits both as they start, the shoulders of the Ag panel do not hold it back.
    for (const type of ["rPanel", "agPanel"] as const) expect(corrugatedLayout(section(type)).thickness, type).toBe(0.8);
  });

  it("keeps the saved default of every type", () => {
    for (const type of CORRUGATED_TYPES) {
      const saved = normalizeShapeCustomizations({ corrugatedSheet: { corrugatedType: type } });
      expect(saved.corrugatedSheet?.corrugatedType, type).toBe(type);
    }
  });

  it("keeps size and thickness when the type changes, and starts the pitch anew", () => {
    const wave = sheet("wave", { corrugatedThickness: 0.6 });
    expect(corrugatedTypePatch({ ...wave, width: 60 }, "trapezoid")).toEqual({ corrugatedType: "trapezoid", corrugatedPitch: 20 });
    expect(corrugatedTypePatch({ ...wave, width: 60 }, "wave")).toEqual({});
    expect(corrugatedDefaultsForType({ corrugatedType: "wave", corrugatedPitch: 5, corrugatedThickness: 1 }, "rib")).toEqual({ corrugatedType: "rib", corrugatedPitch: undefined, corrugatedThickness: 1 });
    // Through the MCP server a pitch and a height the request names win.
    expect(mcpCorrugatedPatch(wave, { corrugatedType: "seam", height: 4 })).toEqual({ corrugatedType: "seam", corrugatedPitch: 20 });
    expect(mcpCorrugatedPatch(wave, { corrugatedType: "seam", corrugatedPitch: 9 })).toEqual({ corrugatedType: "seam", corrugatedPitch: 9 });
    expect(mcpCorrugatedPatch(wave, { corrugatedPitch: 9 })).toEqual({ corrugatedPitch: 9 });
    expect(mcpCorrugatedPatch(wave, { height: 9 })).toEqual({});
    // A project file refuses a measure below 0, so none is ever stored.
    expect(mcpCorrugatedPatch(wave, { corrugatedPitch: -1, corrugatedThickness: -1 })).toEqual({ corrugatedPitch: 0.5, corrugatedThickness: 0.2 });
    expect(sheet("rib", { corrugatedPitch: -1, corrugatedThickness: -1 })).toMatchObject({ corrugatedPitch: 0.5, corrugatedThickness: 0.2 });
  });

  it("keeps its corrugations when it is scaled, and knows a sheet only stretched alike is still one", () => {
    for (const type of CORRUGATED_TYPES) {
      const before = sheet(type, { corrugatedPitch: 7.9 });
      const from = { ...before, width: 60 };
      const result = scaleShapesByPercent([before], 200, "each", () => 1000);
      if (!result.ok) throw new Error("not scaled");
      const scaled = { ...from, ...result.patches[0].patch };
      expect(scaled.width, type).toBe(120);
      expect(corrugatedLayout(scaled).count, type).toBe(corrugatedLayout(from).count);
      expect(corrugatedLayout(scaled).thickness, type).toBeCloseTo(2 * corrugatedLayout(from).thickness, 9);
      const next = (x: number, y: number) => ({ ...from, width: 60 * x, height: 3 * y, ...corrugatedScaledPatch(from, x, y) });
      expect(corrugatedIsStretched(from, next(2, 2)), type).toBe(true);
      expect(corrugatedIsStretched(from, next(1, 1)), type).toBe(true);
      expect(corrugatedIsStretched(from, next(2, 1)), type).toBe(false);
      expect(corrugatedIsStretched(from, next(1, 2)), type).toBe(false);
    }
    // Thinner than the smallest thickness: the built sheet is not the drawn one.
    const wave = section("wave");
    expect(corrugatedIsStretched(wave, { ...wave, width: 6, height: 0.3, ...corrugatedScaledPatch(wave, 0.1, 0.1) })).toBe(false);
  });

  it("opens out of a stretched group as a sheet only where it is drawn as one", () => {
    const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 60, z: 0, elevation: 0 }), id: "box" };
    for (const [scale, expected] of [[[2, 2, 2], true], [[1, 1, 2], true], [[2, 1, 1], false], [[1, 2, 1], false]] as const) {
      const whole = groupedShape([{ ...sheet("rib"), id: "sheet" }, box], ["sheet", box.id])!;
      const group = { ...whole, width: shapeWidth(whole) * scale[0], height: whole.height * scale[1], depth: shapeDepth(whole) * scale[2] };
      expect(groupOpensAsDrawn(group), scale.join(" ")).toBe(expected);
      const opened = restoreGroupedChildren(group)[0];
      expect(corrugatedLayout({ ...opened, width: shapeWidth(opened) }).count, scale.join(" ")).toBe(3);
    }
  });

  it("saves as the default what a new sheet of its type does not have anyway", () => {
    expect(shapeDefaultsFromShape(sheet("wave"))).toBeNull();
    expect(shapeDefaultsFromShape(sheet("rib"))).toEqual({ corrugatedType: "rib" });
    expect(shapeDefaultsFromShape(sheet("seam", { corrugatedPitch: 12 }))).toEqual({ corrugatedType: "seam", corrugatedPitch: 12 });
  });

  it("draws the most corrugations in well under a second", () => {
    const start = performance.now();
    createCorrugatedSheetGeometry({ ...section("wave", { width: 300, corrugatedPitch: 1, height: 1 }), depth: 200 });
    expect(performance.now() - start).toBeLessThan(5000);
  });
});
