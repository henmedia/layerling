import { describe, expect, it } from "vitest";
import { separatesBySketch, sketchOutlineParts, sketchPartAxes, sketchPartsForBody } from "@/lib/sketchOutlineParts";
import { stretchedSketchProfile } from "@/lib/sketchResize";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

/** A closed square outline, its points and lines named after `name`. */
function square(name: string, x: number, z: number, size: number) {
  const corners = [[x, z], [x + size, z], [x + size, z + size], [x, z + size]];
  const points: SketchPoint[] = corners.map(([px, pz], index) => ({ id: `${name}p${index}`, x: px, z: pz }));
  const segments: SketchSegment[] = points.map((point, index) => ({ id: `${name}s${index}`, startId: point.id, endId: points[(index + 1) % 4].id, kind: "line" }));
  return { points, segments };
}

function profileOf(...outlines: Array<{ points: SketchPoint[]; segments: SketchSegment[] }>): SketchProfile {
  return { points: outlines.flatMap((outline) => outline.points), segments: outlines.flatMap((outline) => outline.segments) };
}

const ids = (part: SketchProfile) => part.segments.map((segment) => segment.id).sort();

describe("a sketch taken apart by its outlines (#669)", () => {
  it("gives one part per outline, overlapping ones too, largest first", () => {
    const parts = sketchOutlineParts(profileOf(square("base", 0, 0, 150), square("a", 140, 20, 30)));
    expect(parts).toHaveLength(2);
    expect(ids(parts[0])).toEqual(["bases0", "bases1", "bases2", "bases3"]);
    expect(ids(parts[1])).toEqual(["as0", "as1", "as2", "as3"]);
  });

  it("keeps a hole with the outline it lies in", () => {
    const parts = sketchOutlineParts(profileOf(square("base", 0, 0, 100), square("hole", 10, 10, 20), square("far", 200, 0, 30)));
    expect(parts).toHaveLength(2);
    expect(ids(parts[0])).toHaveLength(8);
    expect(ids(parts[0])).toContain("holes0");
    expect(ids(parts[1])).toEqual(["fars0", "fars1", "fars2", "fars3"]);
  });

  it("gives every part the construction lines, and the pictures to the first only", () => {
    const guide: SketchSegment = { id: "guide", startId: "g0", endId: "g1", construction: true };
    const profile: SketchProfile = {
      ...profileOf(square("a", 0, 0, 50), square("b", 100, 0, 20)),
      images: [{ id: "picture" } as NonNullable<SketchProfile["images"]>[number]],
    };
    profile.points.push({ id: "g0", x: -10, z: 25 }, { id: "g1", x: 200, z: 25 });
    profile.segments.push(guide);
    const parts = sketchOutlineParts(profile);
    expect(parts.map((part) => part.segments.some((segment) => segment.id === "guide"))).toEqual([true, true]);
    expect(parts[1].points.map((point) => point.id)).toContain("g0");
    expect(parts[0].images).toHaveLength(1);
    expect(parts[1].images).toBeUndefined();
  });

  it("leaves a single outline and a sketch built as a line alone", () => {
    expect(sketchOutlineParts(profileOf(square("a", 0, 0, 50)))).toEqual([]);
    const stroked = { ...profileOf(square("a", 0, 0, 50), square("b", 100, 0, 20)), stroke: { width: 2 } as SketchProfile["stroke"] };
    expect(sketchOutlineParts(stroked)).toEqual([]);
  });

  function bodyOf(profile: SketchProfile, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "sketch-body",
      name: "Sketch",
      kind: "mesh",
      x: 0,
      z: 0,
      elevation: 0,
      size: 100,
      width: 120,
      depth: 50,
      height: 10,
      rotation: 0,
      color: "#d41721",
      sketchOperation: "extrude",
      sketchProfile: profile,
      cadBrep: "brep",
      cadBrepFrame: { x: 60, z: 25, elevation: 0, width: 120, depth: 50, height: 10 },
      ...extra,
    } as WorkplaneShape;
  }

  it("allows separating a resized extruded sketch body in width, depth and/or height (Discussion #2521)", () => {
    const profile = profileOf(square("a", 0, 0, 50), square("b", 100, 0, 20));
    expect(separatesBySketch(bodyOf(profile))).toBe(true);
    expect(separatesBySketch(bodyOf(profile, { width: 240 }))).toBe(true);
    expect(separatesBySketch(bodyOf(profile, { depth: 25 }))).toBe(true);
    expect(separatesBySketch(bodyOf(profile, { height: 22 }))).toBe(true);
    expect(separatesBySketch(bodyOf(profile, { width: 180, depth: 75, height: 18 }))).toBe(true);
  });

  it("still refuses bodies that cannot be rebuilt without changing them", () => {
    const profile = profileOf(square("a", 0, 0, 50), square("b", 100, 0, 20));
    expect(separatesBySketch(bodyOf(profile, { edgeTreatments: [{ kind: "fillet", amount: 1, edgeCount: 1 }] }))).toBe(false);
    expect(separatesBySketch(bodyOf(profile, { groupedShapes: [bodyOf(profile)] }))).toBe(false);
    expect(separatesBySketch(bodyOf(profile, { locked: true }))).toBe(false);
    // A sketch hole comes apart by its outlines like a body (Discussion #2568).
    expect(separatesBySketch(bodyOf(profile, { hole: true }))).toBe(true);
    expect(separatesBySketch(bodyOf(profile, { sketchOperation: "revolve" }))).toBe(false);
    expect(separatesBySketch(bodyOf(profile, { sketchOperation: "sweep" }))).toBe(false);
    expect(separatesBySketch(bodyOf({ ...profile, stroke: { width: 2 } as SketchProfile["stroke"] }))).toBe(false);
    expect(separatesBySketch(bodyOf({ ...profile, keyring: { x: 5, z: 5, diameter: 4, border: 2 } as NonNullable<SketchProfile["keyring"]> }))).toBe(false);
    expect(separatesBySketch(bodyOf({ ...profile, inset: { distance: 1, radius: 0 } }))).toBe(false);
  });

  it("stretches outlines, holes, construction lines, template picture and anchor identically to stretchedSketchProfile", () => {
    const guide: SketchSegment = { id: "guide", startId: "g0", endId: "g1", construction: true };
    const profile: SketchProfile = {
      ...profileOf(square("base", 0, 0, 100), square("hole", 10, 10, 20), square("far", 120, 0, 30)),
      images: [{ id: "tpl", src: "data:image/png;base64,", x: 60, z: 40, width: 140, depth: 90, opacity: 0.5, rotation: 30 }],
    };
    // A long construction line shifts the midpoint of all points away from the solid's frame center (75, 50).
    profile.points.push({ id: "g0", x: -100, z: 50 }, { id: "g1", x: 300, z: 50 });
    profile.segments.push(guide);

    const shape = bodyOf(profile, {
      width: 300,
      depth: 50,
      height: 24,
      cadBrepFrame: { x: 75, z: 50, elevation: 0, width: 150, depth: 100, height: 10 },
    });

    const plan = sketchPartsForBody(shape);
    expect(plan).not.toBeNull();
    expect(plan!.profiles).toHaveLength(2);

    const expectedStretched = stretchedSketchProfile(profile, 2, 0.5);
    // Template picture on the largest part matches what "Edit sketch" on the stretched body produces.
    expect(plan!.profiles[0].images).toEqual(expectedStretched.images);
    expect(plan!.profiles[1].images).toBeUndefined();
    // Both parts keep the stretched construction line and the first keeps its hole.
    expect(plan!.profiles[0].segments.map((s) => s.id)).toContain("holes0");
    expect(plan!.profiles[0].segments.map((s) => s.id)).toContain("guide");
    expect(plan!.profiles[1].segments.map((s) => s.id)).toContain("guide");
    // Anchor follows the solid's frame center (75, 50) stretched about the points midpoint (100, 50):
    // 100 + (75 - 100) * 2 = 50, 50 + (50 - 50) * 0.5 = 50.
    expect(plan!.anchor.x).toBeCloseTo(50, 6);
    expect(plan!.anchor.z).toBeCloseTo(50, 6);
  });

  it("flips sketch X/Z axes when the body is mirrored", () => {
    const axes = sketchPartAxes(bodyOf(profileOf(square("a", 0, 0, 10)), { mirrorX: true, mirrorZ: false, rotation: 0 }));
    expect(axes.x[0]).toBeCloseTo(-1, 6);
    expect(axes.z[2]).toBeCloseTo(1, 6);
    const flippedBoth = sketchPartAxes(bodyOf(profileOf(square("a", 0, 0, 10)), { mirrorX: true, mirrorZ: true, rotation: 90 }));
    // Rotating (-1, 0, 0) by +90 deg about Y gives (0, 0, 1); (0, 0, -1) gives (-1, 0, 0).
    expect(flippedBoth.x[2]).toBeCloseTo(1, 6);
    expect(flippedBoth.z[0]).toBeCloseTo(-1, 6);
  });
});
