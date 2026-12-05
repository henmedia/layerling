import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { createBoxFrameGeometry, normalizeBoxFrameOpening, shapeBoxFrame, shapeTakesBoxFrame } from "@/lib/boxFrame";
import { shapeDrillPointAngle } from "@/lib/drillPoint";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { stepSourceForShape } from "@/lib/stepExport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Two plain shapes made to do more: a cylinder that runs only part of the way round (a slice, from twelve o'clock
 * clockwise like the sector), and a box as an open frame, its edges only, an opening cut through in all three
 * directions.
 */

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `test-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 20, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

function signedVolume(geometry: THREE.BufferGeometry) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = source.getAttribute("position");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let volume = 0;
  for (let index = 0; index < position.count; index += 3) {
    a.fromBufferAttribute(position, index);
    b.fromBufferAttribute(position, index + 1);
    c.fromBufferAttribute(position, index + 2);
    volume += a.dot(b.clone().cross(c)) / 6;
  }
  return volume;
}

function openEdges(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const key = (index: number) => [position.getX(index), position.getY(index), position.getZ(index)].map((v) => Math.round(v * 1000)).join(",");
  const edges = new Map<string, number>();
  for (let index = 0; index < position.count; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const from = key(index + corner);
      const to = key(index + ((corner + 1) % 3));
      const reverse = `${to}|${from}`;
      if ((edges.get(reverse) ?? 0) > 0) edges.set(reverse, edges.get(reverse)! - 1);
      else edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count > 0).length;
}

describe("box frame", () => {
  const frameVolume = (w: number, d: number, h: number, x: number, y: number, z: number) => w * d * h - (x * y * h + x * z * d + y * z * w - 2 * x * y * z);

  it("leaves the twelve bars along the edges, closed all round", () => {
    const geometry = createBoxFrameGeometry(30, 20, 40, { x: 26, y: 34, z: 16 });
    expect(openEdges(geometry)).toBe(0);
    expect(signedVolume(geometry)).toBeCloseTo(frameVolume(30, 40, 20, 26, 34, 16), 3);
  });

  it("starts each opening at 0: no cut that way and no face inside the body", () => {
    // Height (z) 0: only the cut from above stays, a square tube, its ends flat - no slit round the sides.
    const tube = createBoxFrameGeometry(30, 20, 40, { x: 26, y: 34, z: 0 });
    expect(openEdges(tube)).toBe(0);
    expect(signedVolume(tube)).toBeCloseTo(frameVolume(30, 40, 20, 26, 34, 0), 3);
    const heights = new Set(Array.from({ length: tube.getAttribute("position").count }, (_, i) => tube.getAttribute("position").getY(i)));
    expect([...heights].sort((a, b) => a - b)).toEqual([-10, 10]);
    // Width (x) 0: only the cut from the side stays.
    const side = createBoxFrameGeometry(30, 20, 40, { x: 0, y: 34, z: 16 });
    expect(openEdges(side)).toBe(0);
    expect(signedVolume(side)).toBeCloseTo(frameVolume(30, 40, 20, 0, 34, 16), 3);
    // All three 0: the whole box, its six faces only.
    const whole = createBoxFrameGeometry(30, 20, 40, { x: 0, y: 0, z: 0 });
    expect(openEdges(whole)).toBe(0);
    expect(signedVolume(whole)).toBeCloseTo(30 * 20 * 40, 3);
    // The setting keeps the 0.
    expect(normalizeBoxFrameOpening(0, 20)).toBe(0);
    expect(shapeBoxFrame(shape("box", { boxFrame: true, boxFrameZ: 0 }))?.z).toBe(0);
  });

  it("frames a Rounded box with a flat top and bottom, its corners rounding the upright outer edges", () => {
    const rounded = shape("roundedBox", { boxFrame: true, cornerFillet: 3, topBottomFillet: 0, width: 30, depth: 40, height: 20, boxFrameX: 26, boxFrameY: 34, boxFrameZ: 16 });
    expect(shapeTakesBoxFrame(rounded)).toBe(true);
    const frame = shapeBoxFrame(rounded)!;
    expect(frame.radii).toEqual([3, 3, 3, 3]);
    // The openings across keep the rounding clear: bars at least 3 mm, so 30 - 6 and 40 - 6; the one up stays.
    expect([frame.x, frame.y, frame.z]).toEqual([24, 34, 16]);
    const geometry = createBoxFrameGeometry(30, 20, 40, frame);
    expect(openEdges(geometry)).toBe(0);
    // Each corner loses r² less the quarter circle all the way up; the drawn arc is a polygon inside it.
    const exact = frameVolume(30, 40, 20, 24, 34, 16) - 4 * 9 * (1 - Math.PI / 4) * 20;
    // Six straight pieces to a quarter at 3 mm: the chords leave each corner a sliver short of the arc.
    const sliver = (9 / 2) * (Math.PI / 2 - 6 * Math.sin(Math.PI / 12));
    // The opening's corners round like the outside (3 mm), leaving slivers above and below the side cuts.
    expect(signedVolume(geometry)).toBeCloseTo(exact - 4 * sliver * 20 + 4 * (9 * (1 - Math.PI / 4) + sliver) * (20 - 16), 2);
    // Its own corners, and the exact body is the kernel's frame with them.
    const own = shapeBoxFrame({ ...rounded, cornerFillets: [0, 2, 0, 4] })!;
    expect(own.radii).toEqual([0, 2, 0, 4]);
    expect(openEdges(createBoxFrameGeometry(30, 20, 40, own))).toBe(0);
    const part = cadModifierPrimitiveForAnalyticShape(rounded);
    expect(part).toMatchObject({ kind: "box", width: 30, depth: 40, height: 20, frame: { x: 24, y: 34, z: 16, radii: [3, 3, 3, 3] } });
    expect(stepSourceForShape(rounded)).toBe("primitive");
    expect(cadModifierProfileForShape(rounded)).toBeNull();
  });

  it("rounds the upright corners of the opening from above like the outside, or on their own", () => {
    const rounded = shape("roundedBox", { boxFrame: true, cornerFillet: 3, topBottomFillet: 0, width: 30, depth: 40, height: 20, boxFrameX: 24, boxFrameY: 34, boxFrameZ: 16 });
    expect(shapeBoxFrame(rounded)!.innerRadii).toEqual([3, 3, 3, 3]);
    expect(shapeBoxFrame({ ...rounded, cornerFillets: [0, 2, 0, 4] })!.innerRadii).toEqual([0, 2, 0, 4]);
    expect(shapeBoxFrame({ ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 5 })!.innerRadii).toEqual([5, 5, 5, 5]);
    // At most half the opening's narrower side; on its own also on a plain box; none without an opening from above.
    expect(shapeBoxFrame({ ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 50 })!.innerRadii).toEqual([12, 12, 12, 12]);
    expect(shapeBoxFrame({ ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 0 })!.innerRadii).toBeUndefined();
    expect(shapeBoxFrame(shape("box", { boxFrame: true }))!.innerRadii).toBeUndefined();
    expect(shapeBoxFrame(shape("box", { boxFrame: true, boxFrameInnerOwn: true, boxFrameInnerRadius: 2 }))!.innerRadii).toEqual([2, 2, 2, 2]);
    expect(shapeBoxFrame({ ...rounded, boxFrameX: 0 })!.innerRadii).toBeUndefined();

    // The mesh is closed, with the slivers in the opening's corners above and below the side cuts.
    const sliver = (r: number, steps: number) => r * r - ((r * r) / 2) * steps * Math.sin(Math.PI / (2 * steps));
    for (const [frame, outerSteps, innerSteps] of [
      [shapeBoxFrame(rounded)!, 6, 6],
      [shapeBoxFrame({ ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 5 })!, 6, 10],
      [shapeBoxFrame({ ...rounded, boxFrameZ: 0 })!, 6, 6],
    ] as const) {
      const geometry = createBoxFrameGeometry(30, 20, 40, frame);
      expect(openEdges(geometry)).toBe(0);
      const r = frame.radii![0];
      const ri = frame.innerRadii![0];
      const outsideLoss = 4 * sliver(r, outerSteps) * 20;
      const insideGain = 4 * sliver(ri, innerSteps) * (20 - frame.z);
      expect(signedVolume(geometry)).toBeCloseTo(frameVolume(30, 40, 20, frame.x, frame.y, frame.z) - outsideLoss + insideGain, 2);
    }
    // The exact body gets them too.
    expect(cadModifierPrimitiveForAnalyticShape(rounded)).toMatchObject({ frame: { innerRadii: [3, 3, 3, 3] } });
    // The drawn body is built again whenever the frame, its corners or the opening's corners change.
    const signatures = new Set([
      rounded,
      { ...rounded, boxFrame: false },
      { ...rounded, boxFrameX: 20 },
      { ...rounded, cornerFillet: 2 },
      { ...rounded, cornerFillets: [0, 2, 0, 3] as [number, number, number, number] },
      { ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 5 },
      { ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 6 },
      { ...rounded, boxFrameInnerOwn: true, boxFrameInnerRadius: 6, boxFrameInnerEach: true, boxFrameInnerFront: 2 },
    ].map((variant) => shapeGeometrySignature(variant)));
    expect(signatures.size).toBe(8);
  });

  it("frames a Rounded box with no rounding as a plain frame (its rounded top and bottom: boxFrameEnds.test.ts)", () => {
    expect(shapeBoxFrame(shape("roundedBox", { boxFrame: true, cornerFillet: 0, topBottomFillet: 0 }))?.radii).toBeUndefined();
  });

  it("gives a box 2 mm bars when it is first made a frame, and none while it is solid", () => {
    expect(shapeBoxFrame(shape("box"))).toBeNull();
    expect(shapeBoxFrame(shape("box", { boxFrame: true }))).toEqual({ x: 26, y: 26, z: 16 });
    expect(shapeBoxFrame(shape("box", { boxFrame: true, boxFrameX: 100 }))!.x).toBeCloseTo(29.8);
  });

  it("cannot frame a sloped or tapered box", () => {
    expect(shapeBoxFrame(shape("box", { boxFrame: true, taperTopWidth: 10 }))).toBeNull();
  });

  it("hands the exact body the opening", () => {
    expect(cadModifierPrimitiveForAnalyticShape(shape("box", { boxFrame: true, boxFrameX: 20 }))).toMatchObject({ kind: "box", frame: { x: 20, y: 26, z: 16 } });
    expect((cadModifierPrimitiveForAnalyticShape(shape("box")) as { frame?: unknown }).frame).toBeUndefined();
  });
});

describe("cylinder slice", () => {
  it("is the sector of its angle, from twelve o'clock clockwise", () => {
    const geometry = createSectorGeometry({ width: 30, depth: 30, height: 20, sectorAngle: 90 });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(0, 3);
    expect(box.max.x).toBeCloseTo(15, 1);
    expect(box.max.z).toBeCloseTo(0, 3);
    expect(box.min.z).toBeCloseTo(-15, 1);
    expect(signedVolume(geometry) / ((Math.PI * 15 * 15 * 20) / 4)).toBeCloseTo(1, 2);
  });

  it("gets no drill point, also set as a hole", () => {
    expect(shapeDrillPointAngle(shape("cylinder", { hole: true, drillPointAngle: 118 }))).toBe(118);
    expect(shapeDrillPointAngle(shape("cylinder", { hole: true, drillPointAngle: 118, cylinderAngle: 90 }))).toBeUndefined();
  });

  it("goes to the exact body as its outline pushed up, with a true arc", () => {
    const sliced = shape("cylinder", { cylinderAngle: 90 });
    expect(cadModifierPrimitiveForAnalyticShape(sliced)).toBeNull();
    const profile = cadModifierProfileForShape(sliced);
    expect(profile?.loops).toHaveLength(1);
    expect(profile?.loops[0].segments.some((segment) => segment.kind === "arc")).toBe(true);
    expect(stepSourceForShape(sliced)).toBe("profile");
    expect(stepSourceForShape(shape("cylinder"))).toBe("primitive");
  });
});
