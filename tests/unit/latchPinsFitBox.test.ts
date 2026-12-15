import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createLatchGeometry, latchBox, latchPartSwitch, latchPlan, type LatchPlacement } from "@/lib/latchShape";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { holeHeadSize, normalizeHolePattern } from "@/lib/holePattern";
import type { WorkplaneShape } from "@/types/layerling";

const asset = toolbarShapeAssets.find((entry) => entry.kind === "latch")!;

function box(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

/** The two pins' middles at the wall, on the plate: the box's middle, turned and mirrored as the editor does. */
function pins(shape: LatchPlacement) {
  const plan = latchPlan(shape);
  const depth = shape.depth ?? plan.depth;
  const middle = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const turn = new THREE.Euler(...[shape.rotationX, shape.rotation, shape.rotationZ].map((angle) => THREE.MathUtils.degToRad(angle ?? 0)) as [number, number, number], "XYZ");
  return [plan.bodyPin, plan.lidPin].map((pin) => new THREE.Vector3(0, pin * (shape.height / plan.height) - shape.height / 2, -plan.clipNear * (depth / plan.depth) - depth / 2)
    .multiply(new THREE.Vector3(shape.mirrorX ? -1 : 1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1)).applyEuler(turn).add(middle));
}

const switched = (shape: LatchPlacement, latchPart: "both" | "pins" | "clip") => {
  const next = { ...shape, ...latchPartSwitch(shape, { latchPart }) };
  return { ...next, ...latchBox(next) };
};

describe("the latch's pins without the clip (GP4-09)", () => {
  it("stand on the bottom of their box and fill it, from the library too", () => {
    for (const settings of [{}, { latchWidth: 30, latchGrip: 1 }, { latchWidth: 6, latchGrip: 0.05, latchSpacing: 40 }]) {
      const shape = makeShapeFromAsset(asset, { x: 0, z: 0 }, { latchPart: "pins", ...settings });
      const size = box(createLatchGeometry(shape as LatchPlacement));
      expect(size.min.y).toBeCloseTo(0, 5);
      expect(size.max.y).toBeCloseTo(shape.height, 5);
      expect(size.min.z).toBeCloseTo(-shape.depth! / 2, 5);
      // The cheeks are drawn in facets: their round front ends a few thousandths before the true circle.
      expect(Math.abs(size.max.z - shape.depth! / 2)).toBeLessThan(0.02);
      expect(size.max.x - size.min.x).toBeCloseTo(shape.width!, 5);
      const plan = latchPlan(shape);
      expect(shape.height).toBeCloseTo(plan.height, 9);
      expect(plan.lidPin - plan.bodyPin).toBeCloseTo(plan.measures.spacing, 9);
    }
  });

  it("leaves the pins of a design saved before as they were: box, size and place", () => {
    const old = { kind: "latch", latchPart: "pins" as const, latchWidth: 12, latchGrip: 0.3 };
    const size = latchBox(old);
    expect(size.height).toBeCloseTo(latchBox({ latchPart: "both" }).height, 9);
    const mesh = box(createLatchGeometry({ ...old, ...size }));
    // The 2.23 mm of the clip's tab below the body's pin are still there, and nothing is stretched.
    expect(mesh.min.y).toBeCloseTo(2.23, 2);
    expect(mesh.max.y).toBeCloseTo(size.height, 5);
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), ...old, ...size, latchPinsFitBox: undefined } as WorkplaneShape;
    const ys = meshForShape(shape).vertices.map((vertex) => vertex[1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(mesh.max.y - mesh.min.y, 4);
  });

  it("keeps the pins in place when the clip is left out and comes back, turned, mirrored and stretched too", () => {
    const base: LatchPlacement = { latchPart: "both", latchWidth: 12, latchGrip: 0.3, x: 7, z: -3, elevation: 10, ...latchBox({}) };
    const places: Partial<LatchPlacement>[] = [{}, { rotation: 90 }, { rotationX: 30, rotation: 50, rotationZ: -70 }, { rotation: 20, mirrorZ: true }, { rotationX: 90, mirrorY: true, mirrorX: true }];
    for (const place of places) {
      const both = { ...base, ...place };
      const alone = switched(both, "pins");
      const again = switched(alone, "both");
      pins(both).forEach((pin, i) => {
        expect(pins(alone)[i].distanceTo(pin)).toBeLessThan(1e-3);
        expect(pins(again)[i].distanceTo(pin)).toBeLessThan(1e-3);
      });
      expect(alone.height).toBeLessThan(both.height);
    }
    // The body's pin stays when the box was stretched: the switch takes the latch's own size again.
    const tall = { ...base, height: base.height * 1.5, depth: base.depth! * 2 };
    expect(pins(switched(tall, "pins"))[0].distanceTo(pins(tall)[0])).toBeLessThan(1e-3);
  });

  it("goes on standing on the plate, the wall staying where it is, and leaves a part that is not switched alone", () => {
    const both: LatchPlacement = { latchPart: "both", x: 0, z: 0, elevation: 0, ...latchBox({}) };
    const alone = switched(both, "pins");
    expect(alone.elevation).toBe(0);
    expect(pins(alone)[0].z).toBeCloseTo(pins(both)[0].z, 3);
    const old: LatchPlacement = { latchPart: "pins", x: 0, z: 0, elevation: 5, ...latchBox({ latchPart: "pins" }) };
    expect(latchPartSwitch(old, { latchPart: "pins" })).toEqual({ latchPart: "pins" });
    // Pins saved before come back from the clip's room without a step.
    expect(pins(switched(old, "both"))[0].distanceTo(pins(old)[0])).toBeLessThan(1e-3);
    expect(latchPartSwitch(both, { latchPart: "clip" })).not.toHaveProperty("x");
  });
});

describe("the head of a very wide hole (GP4-09)", () => {
  it("is always wider than its shaft", () => {
    for (const size of [99.8, 199.4, 199.8, 200]) {
      expect(holeHeadSize({ size, headSize: 200 })).toBeGreaterThanOrEqual(size + 0.5);
      expect(normalizeHolePattern({ form: "round", holeType: "countersink", size }).headSize).toBeGreaterThanOrEqual(size + 0.5);
    }
    expect(holeHeadSize({ size: 150 })).toBe(200);
    expect(holeHeadSize({ size: 4, headSize: 500 })).toBe(200);
    expect(holeHeadSize({ size: 4 })).toBe(8);
  });
});
