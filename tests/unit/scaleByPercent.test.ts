import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { resizedShapePatchFromFrame } from "@/components/workplane/viewportResize";
import { meshForShape } from "@/lib/editorMeshCore";
import { footprintFollowerPatch, isUnchangedPercent, scaledHorizontalShapePatch, scaleShapesByPercent } from "@/lib/scaleByPercent";
import { loadTextFonts } from "@/lib/textFonts";
import { curvedTextPatch } from "@/lib/textGeometry";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, size = 10, elevation = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#888888", x, z, elevation, size, width: size, depth: size, height: size, rotation: 0, ...extra } as WorkplaneShape;
}

const noLimit = () => 10_000;

/** Width and depth of a body's bottom and top faces as its mesh has them, and its height. */
function endsOf(shape: WorkplaneShape) {
  const { vertices } = meshForShape(shape);
  const ys = vertices.map((vertex) => vertex[1]);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const face = (y: number) => {
    const points = vertices.filter((vertex) => Math.abs(vertex[1] - y) < 1e-6);
    return [0, 2].map((axis) => Number((Math.max(...points.map((point) => point[axis])) - Math.min(...points.map((point) => point[axis]))).toFixed(3)));
  };
  return { bottom: face(low), top: face(high), height: Number((high - low).toFixed(3)) };
}
const patchOf = (result: ReturnType<typeof scaleShapesByPercent>, id: string) => {
  if (!result.ok) throw new Error(result.reason);
  return result.patches.find((entry) => entry.id === id)!.patch;
};

describe("scaling by percent (#179)", () => {
  it("makes a single part larger in every direction and keeps its bottom on the plate", () => {
    const patch = patchOf(scaleShapesByPercent([box("a", 5, -3)], 120, "together", noLimit), "a");
    expect(patch.width).toBeCloseTo(12, 9);
    expect(patch.depth).toBeCloseTo(12, 9);
    expect(patch.height).toBeCloseTo(12, 9);
    expect(patch.x).toBeCloseTo(5, 9);
    expect(patch.z).toBeCloseTo(-3, 9);
    expect(patch.elevation).toBeCloseTo(0, 9);
  });

  it("takes a percentage with decimals as it is (#817)", () => {
    expect(patchOf(scaleShapesByPercent([box("a", 0, 0, 40)], 102.5, "together", noLimit), "a").width).toBeCloseTo(41, 9);
    expect(isUnchangedPercent(100)).toBe(true);
    expect(isUnchangedPercent(100.4)).toBe(false);
    expect(isUnchangedPercent(99.75)).toBe(false);
  });

  it("together: the layout grows around the common centre", () => {
    // Two boxes 20 mm apart, centre to centre; at 150 % they are 30 mm apart.
    const result = scaleShapesByPercent([box("a", -10, 0), box("b", 10, 0)], 150, "together", noLimit);
    expect(patchOf(result, "a").x).toBeCloseTo(-15, 9);
    expect(patchOf(result, "b").x).toBeCloseTo(15, 9);
    expect(patchOf(result, "b").width).toBeCloseTo(15, 9);
  });

  it("together: a part on top of another rises with it, the lowest bottom stays", () => {
    const result = scaleShapesByPercent([box("base", 0, 0), box("top", 0, 0, 10, 10)], 200, "together", noLimit);
    expect(patchOf(result, "base").elevation).toBeCloseTo(0, 9);
    expect(patchOf(result, "top").elevation).toBeCloseTo(20, 9);
  });

  it("each: every part grows where it stands, a raised one keeps its bottom", () => {
    const result = scaleShapesByPercent([box("a", -10, 0), box("b", 10, 0, 10, 5)], 150, "each", noLimit);
    expect(patchOf(result, "a").x).toBeCloseTo(-10, 9);
    expect(patchOf(result, "b").x).toBeCloseTo(10, 9);
    expect(patchOf(result, "b").elevation).toBeCloseTo(5, 9);
  });

  it("scales a cone's base radius and a taper with it", () => {
    const cone = box("c", 0, 0, 20, 0, { kind: "cone", baseRadius: 10 });
    expect(patchOf(scaleShapesByPercent([cone], 50, "together", noLimit), "c").baseRadius).toBeCloseTo(5, 9);
  });

  // A cone's top radius, a pyramid's top face and a lean are kept in millimetres: they stayed as they were, so a
  // frustum at a quarter of its size stood on its small end.
  it("scales the top radius of a cone with it", () => {
    const cone = box("c", 0, 0, 20, 0, { kind: "cone", baseRadius: 10, topRadius: 5, sides: 64 });
    const patch = patchOf(scaleShapesByPercent([cone], 25, "together", noLimit), "c");
    expect(patch.baseRadius).toBeCloseTo(2.5, 9);
    expect(patch.topRadius).toBeCloseTo(1.25, 9);
    expect(endsOf({ ...cone, ...patch })).toEqual({ bottom: [5, 5], top: [2.5, 2.5], height: 5 });
    // A cone that never had a top radius gets none.
    expect("topRadius" in patchOf(scaleShapesByPercent([box("p", 0, 0, 20, 0, { kind: "cone", baseRadius: 10 })], 25, "together", noLimit), "p")).toBe(false);
  });

  // A cone on its tip has a base radius of 0 (made by MCP or a script). Every resize set the base to half the width,
  // so the tip became a cone's wide end and the body a truncated cone.
  it("keeps a cone that stands on its tip on its tip", () => {
    const cone = box("c", 0, 0, 20, 0, { kind: "cone", baseRadius: 0, topRadius: 10, sides: 64 });
    for (const patch of [
      scaledHorizontalShapePatch(cone, 2, 2),
      resizedShapePatchFromFrame(cone, new THREE.Vector3(0, 10, 0), 40, 40),
      patchOf(scaleShapesByPercent([cone], 200, "together", noLimit), "c"),
    ]) {
      expect(patch.baseRadius).toBe(0);
      expect(patch.topRadius).toBeCloseTo(20, 9);
    }
  });

  it("keeps the top of a cone round in step with its base when only the width grows", () => {
    const cone = box("c", 0, 0, 20, 0, { kind: "cone", baseRadius: 10, topRadius: 5, sides: 64 });
    // Before, the top kept its 5 mm along the width and was squeezed to 2.5 mm across.
    for (const patch of [scaledHorizontalShapePatch(cone, 2, 1), resizedShapePatchFromFrame(cone, new THREE.Vector3(0, 10, 0), 40, 20)]) {
      expect(patch.topRadius).toBeCloseTo(10, 9);
      expect(endsOf({ ...cone, ...patch })).toEqual({ bottom: [40, 20], top: [20, 10], height: 20 });
    }
    // Longer only: the top is drawn with the footprint's stretch, the radius stays.
    const longer = resizedShapePatchFromFrame(cone, new THREE.Vector3(0, 10, 0), 20, 40);
    expect(longer.topRadius).toBeCloseTo(5, 9);
    expect(endsOf({ ...cone, ...longer })).toEqual({ bottom: [20, 40], top: [10, 20], height: 20 });
  });

  it("scales the top face of a pyramid with it, each side by its own direction", () => {
    const pyramid = box("p", 0, 0, 20, 0, { kind: "pyramid", sides: 4, topWidth: 10, topDepth: 8 });
    const half = patchOf(scaleShapesByPercent([pyramid], 50, "together", noLimit), "p");
    expect(half.topWidth).toBeCloseTo(5, 9);
    expect(half.topDepth).toBeCloseTo(4, 9);
    expect(endsOf({ ...pyramid, ...half })).toEqual({ bottom: [10, 10], top: [5, 4], height: 10 });
    const wider = resizedShapePatchFromFrame(pyramid, new THREE.Vector3(0, 10, 0), 40, 20);
    expect(wider.topWidth).toBeCloseTo(20, 9);
    expect(wider.topDepth).toBeCloseTo(8, 9);
    // A pyramid with a point keeps it.
    const pointed = scaledHorizontalShapePatch(box("q", 0, 0, 20, 0, { kind: "pyramid", sides: 4, topWidth: 0, topDepth: 0 }), 2, 2);
    expect("topWidth" in pointed || "topDepth" in pointed).toBe(false);
  });

  it("scales a lean of the top with it", () => {
    const leaning = box("l", 0, 0, 20, 0, { extrudeTopOffsetX: 8, extrudeTopOffsetZ: -4 });
    const half = patchOf(scaleShapesByPercent([leaning], 50, "together", noLimit), "l");
    expect(half.extrudeTopOffsetX).toBeCloseTo(4, 9);
    expect(half.extrudeTopOffsetZ).toBeCloseTo(-2, 9);
    const wider = resizedShapePatchFromFrame(leaning, new THREE.Vector3(0, 10, 0), 40, 20);
    expect(wider.extrudeTopOffsetX).toBeCloseTo(16, 9);
    expect(wider.extrudeTopOffsetZ).toBeCloseTo(-4, 9);
    // A body that stands straight gets no lean.
    const straight = scaledHorizontalShapePatch(box("s", 0, 0), 2, 2);
    expect("extrudeTopOffsetX" in straight || "extrudeTopOffsetZ" in straight).toBe(false);
  });

  it("leaves top radius, top face and lean as they are where the footprint stays", () => {
    const cone = box("c", 0, 0, 20, 0, { kind: "cone", baseRadius: 10, topRadius: 5 });
    const pyramid = box("p", 0, 0, 20, 0, { kind: "pyramid", sides: 4, topWidth: 10, topDepth: 8, extrudeTopOffsetX: 3 });
    expect(footprintFollowerPatch(cone, 1, 1)).toEqual({ topRadius: 5 });
    expect(footprintFollowerPatch(pyramid, 1, 1)).toEqual({ topWidth: 10, topDepth: 8, extrudeTopOffsetX: 3 });
  });

  it("refuses percentages out of range and sizes beyond the limit", () => {
    expect(scaleShapesByPercent([box("a", 0, 0)], 0, "together", noLimit)).toEqual({ ok: false, reason: "percent" });
    expect(scaleShapesByPercent([box("a", 0, 0)], Number.NaN, "together", noLimit)).toEqual({ ok: false, reason: "percent" });
    expect(scaleShapesByPercent([box("a", 0, 0)], 300, "together", () => 25)).toEqual({ ok: false, reason: "tooLarge", name: "a" });
  });
});

// Curved text is its radius and letter size, and its box follows them. Scaled by its box alone it kept both: the
// letters were drawn to fit the larger box, the panel went on showing the old values, and the next change of the
// text measured the box anew from them, back at the old size.
describe("scaling curved text by percent", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  const straight = box("t", 0, 0, 40, 0, { kind: "text", text: "Hello", font: "Sans", width: 40, depth: 20, height: 2 });
  const curved = () => ({ ...straight, ...curvedTextPatch(straight, { textCurved: true, textRadius: 25, textSize: 10 }) }) as WorkplaneShape;

  it("scales radius and letter size with the box", () => {
    const text = curved();
    const patch = patchOf(scaleShapesByPercent([text], 150, "together", noLimit), "t");
    expect(patch.textSize).toBeCloseTo(15, 6);
    expect(patch.textRadius).toBeCloseTo(37.5, 6);
    expect(patch.width).toBeCloseTo(text.width! * 1.5, 2);
    expect(patch.depth).toBeCloseTo(text.depth * 1.5, 2);
    expect(patch.height).toBeCloseTo(3, 9);
    // A change of the text afterwards keeps the new size.
    const scaled = { ...text, ...patch } as WorkplaneShape;
    const edited = { ...scaled, ...curvedTextPatch(scaled, { text: "Hallo" }) } as WorkplaneShape;
    expect(edited.textSize).toBeCloseTo(15, 6);
    expect(edited.width!).toBeGreaterThan(text.width! * 1.3);
  });

  it("gives the same when the editor keeps the box in step once more", () => {
    const text = curved();
    const patch = scaledHorizontalShapePatch(text, 1.5, 1.5);
    const again = curvedTextPatch(text, patch);
    expect(again.textSize).toBe(patch.textSize);
    expect(again.textRadius).toBe(patch.textRadius);
    expect(again.width).toBeCloseTo(patch.width!, 6);
    expect(again.depth).toBeCloseTo(patch.depth!, 6);
  });

  it("leaves straight text to fill its box", () => {
    const patch = scaledHorizontalShapePatch(straight, 1.5, 1.5);
    expect(patch.width).toBeCloseTo(60, 9);
    expect(patch.depth).toBeCloseTo(30, 9);
    expect("textSize" in patch || "textRadius" in patch).toBe(false);
  });
});
