import { describe, expect, it } from "vitest";
import { revolveAxisShift } from "@/lib/revolveAxis";
import { revolveEditVerticalTurn } from "@/lib/sketchEditTurn";
import {
  revolveBodyStretch,
  scaledRevolveSettings,
  scaledRevolveSketchProfile,
  sketchBodyStretch,
  stretchedSketchProfile,
} from "@/lib/sketchResize";
import { MAX_SKETCH_REVOLVE_PITCH } from "@/lib/sketchRevolve";
import { MAX_SKETCH_STROKE_WIDTH, MIN_SKETCH_STROKE_WIDTH } from "@/lib/sketchStroke";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

const profile: SketchProfile = {
  points: [
    { id: "a", x: 0, z: 0 },
    { id: "b", x: 40, z: 0, handleOut: { x: 50, z: 10 } },
    { id: "c", x: 40, z: 20, handleIn: { x: 30, z: 30 } },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b", kind: "line" },
    { id: "bc", startId: "b", endId: "c", kind: "bezier" },
    { id: "ca", startId: "c", endId: "a", kind: "line" },
  ],
};

function body(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "s", name: "Sketch extrusion", kind: "mesh", color: "#d41721", x: 0, z: 0, elevation: 0, size: 40,
    width: 40, depth: 20, height: 10, rotation: 0, locked: false, hidden: false,
    sketchProfile: profile, sketchOperation: "extrude", cadBrep: "brep",
    cadBrepFrame: { width: 40, depth: 20, height: 10 } as WorkplaneShape["cadBrepFrame"],
    ...overrides,
  } as WorkplaneShape;
}

describe("resizing a sketch body (#115)", () => {
  it("notices a body resized since its exact body was built, and only then", () => {
    expect(sketchBodyStretch(body())).toBeNull();
    expect(sketchBodyStretch(body({ height: 30 }))).toEqual({ x: 1, z: 1, height: 30 });
    expect(sketchBodyStretch(body({ width: 80, depth: 10 }))).toEqual({ x: 2, z: 0.5, height: 10 });
    // A revolved sketch, a filleted body or one without its exact body is left as it is.
    expect(sketchBodyStretch(body({ height: 30, sketchOperation: "revolve" }))).toBeNull();
    expect(sketchBodyStretch(body({ height: 30, edgeTreatments: [{ kind: "fillet", amount: 1, edgeCount: 1 }] }))).toBeNull();
    expect(sketchBodyStretch(body({ height: 30, cadBrep: undefined }))).toBeNull();
  });

  it("stretches the sketch of a face tool body so the body, set in again, takes the new size", () => {
    // A 60 x 30 rectangle built 3 mm inside is a 54 x 24 body. Pulled to 64 wide, the sketch must reach 70.
    const rectangle: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 60, z: 0 }, { id: "c", x: 60, z: 30 }, { id: "d", x: 0, z: 30 }],
      segments: [{ id: "ab", startId: "a", endId: "b" }, { id: "bc", startId: "b", endId: "c" }, { id: "cd", startId: "c", endId: "d" }, { id: "da", startId: "d", endId: "a" }],
      inset: { distance: 3, radius: 2 },
    };
    const stretch = sketchBodyStretch(body({ sketchProfile: rectangle, width: 64, depth: 24, cadBrepFrame: { width: 54, depth: 24, height: 10 } as WorkplaneShape["cadBrepFrame"] }));
    expect(stretch?.x).toBeCloseTo(70 / 60, 9);
    expect(stretch?.z).toBeCloseTo(1, 9);
    expect(stretchedSketchProfile(rectangle, 2, 1).inset).toEqual({ distance: 3, radius: 2 });
  });

  it("measures the closed outlines only, not a construction line reaching past them", () => {
    const rectangle: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 }, { id: "b", x: 60, z: 0 }, { id: "c", x: 60, z: 30 }, { id: "d", x: 0, z: 30 },
        { id: "e", x: -20, z: 15 }, { id: "f", x: 80, z: 15 },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b" }, { id: "bc", startId: "b", endId: "c" }, { id: "cd", startId: "c", endId: "d" }, { id: "da", startId: "d", endId: "a" },
        { id: "ef", startId: "e", endId: "f", construction: true },
      ],
      inset: { distance: 3, radius: 0 },
    };
    const stretch = sketchBodyStretch(body({ sketchProfile: rectangle, width: 64, depth: 24, cadBrepFrame: { width: 54, depth: 24, height: 10 } as WorkplaneShape["cadBrepFrame"] }));
    expect(stretch?.x).toBeCloseTo(70 / 60, 9);
  });

  it("measures what the inset took off a sketch with slanted sides, not twice the inset", () => {
    // A triangle 20 wide set in by 2 is 13.07 wide, 6.93 narrower than its sketch, not 4.
    const triangle: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 20, z: 0 }, { id: "c", x: 10, z: 17.32 }],
      segments: [{ id: "ab", startId: "a", endId: "b" }, { id: "bc", startId: "b", endId: "c" }, { id: "ca", startId: "c", endId: "a" }],
      inset: { distance: 2, radius: 0 },
    };
    const stretch = sketchBodyStretch(body({ sketchProfile: triangle, width: 26.14, depth: 10.39, cadBrepFrame: { width: 13.07, depth: 10.39, height: 10 } as WorkplaneShape["cadBrepFrame"] }));
    expect(stretch?.x).toBeCloseTo((26.14 + 6.93) / 20, 6);
  });

  it("stretches points and curve handles about the middle of the sketch", () => {
    const stretched = stretchedSketchProfile(profile, 2, 0.5);
    expect(stretched.points.map((point) => [point.x, point.z])).toEqual([[-20, 5], [60, 5], [60, 15]]);
    expect(stretched.points[1].handleOut).toEqual({ x: 80, z: 10 });
    expect(stretched.points[2].handleIn).toEqual({ x: 40, z: 20 });
    expect(stretched.segments).toEqual(profile.segments);
    // The original is left alone.
    expect(profile.points[1].x).toBe(40);
  });

  it("stretches the pictures traced in the sketch with its outline", () => {
    const picture = { id: "i", name: "p.png", dataUrl: "data:", mimeType: "image/png", pixelWidth: 100, pixelHeight: 40, x: 30, z: 15, width: 10, depth: 4 };
    const stretched = stretchedSketchProfile({ ...profile, images: [picture, { ...picture, id: "turned", rotation: 90, crop: { left: 0.1, top: 0, right: 0, bottom: 0 } }, { ...picture, id: "slanted", rotation: 45 }] }, 2, 0.5);
    // The middle moves as a point there would, and the sides stretch with the plate.
    expect(stretched.images?.[0]).toEqual({ ...picture, x: 40, z: 12.5, width: 20, depth: 2 });
    // A picture turned a quarter lies with its width along the plate's depth.
    const turned = stretched.images?.[1];
    expect([turned?.x, turned?.z, turned?.rotation]).toEqual([40, 12.5, 90]);
    expect(turned?.width).toBeCloseTo(5, 9);
    expect(turned?.depth).toBeCloseTo(8, 9);
    expect(turned?.crop).toEqual({ left: 0.1, top: 0, right: 0, bottom: 0 });
    // A slanted one cannot lean: it keeps its angle, and each side takes the length it is stretched to.
    const slanted = stretched.images?.[2];
    expect(slanted?.rotation).toBe(45);
    expect(slanted?.width).toBeCloseTo(10 * Math.hypot(2, 0.5) * Math.SQRT1_2, 9);
    expect(slanted?.depth).toBeCloseTo(4 * Math.hypot(2, 0.5) * Math.SQRT1_2, 9);
    // Stretched evenly, a picture at any angle is simply that much larger.
    const even = stretchedSketchProfile({ ...profile, images: [{ ...picture, rotation: 30 }] }, 3, 3).images?.[0];
    expect(even?.width).toBeCloseTo(30, 9);
    expect(even?.depth).toBeCloseTo(12, 9);
    expect(even?.rotation).toBe(30);
  });

  it("keeps what a swept section and an open sketch carry, and copies a flush layer's pocket", () => {
    const pocket = { grow: 1.5, join: "round" as const };
    const full: SketchProfile = { ...profile, sweepAnchor: "left", sweepEndSize: 50, notes: [{ id: "n", text: "here", x: 40, z: 20, offPlane: 0.25 }], flush: { depth: 0.6, height: 2, pocket } };
    const stretched = stretchedSketchProfile(full, 2, 0.5);
    expect(stretched.sweepAnchor).toBe("left");
    expect(stretched.sweepEndSize).toBe(50);
    // A note stays on the corner it was put at.
    expect(stretched.notes).toEqual([{ id: "n", text: "here", x: 60, z: 15, offPlane: 0.25 }]);
    expect(stretched.flush).toEqual({ depth: 0.6, height: 2, pocket });
    expect(stretched.flush?.pocket).not.toBe(pocket);
    // The usual values are left out, as everywhere else, and nothing is added to a sketch without them.
    const plain = stretchedSketchProfile({ ...profile, sweepAnchor: "center", sweepEndSize: 100 }, 2, 0.5);
    expect(Object.keys(plain).sort()).toEqual(["images", "points", "segments"]);
  });
});

describe("resizing a revolved sketch body", () => {
  const ringProfile: SketchProfile = {
    points: [
      { id: "r1", x: -10, z: -20 },
      { id: "r2", x: -5, z: -20, handleOut: { x: -5, z: -15 } },
      { id: "r3", x: -5, z: -5, handleIn: { x: -6, z: -5 } },
      { id: "r4", x: -10, z: -5 },
    ],
    segments: [
      { id: "s1", startId: "r1", endId: "r2", kind: "line" },
      { id: "s2", startId: "r2", endId: "r3", kind: "bezier" },
      { id: "s3", startId: "r3", endId: "r4", kind: "line" },
      { id: "s4", startId: "r4", endId: "r1", kind: "line" },
    ],
  };

  function revolveBody(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "rev", name: "Sketch revolve", kind: "mesh", color: "#78b96b", x: 0, z: 0, elevation: 5,
      size: 20, width: 20, depth: 20, height: 15, rotation: 0, locked: false, hidden: false,
      sketchProfile: ringProfile, sketchOperation: "revolve",
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 6 },
      cadBrep: "brep",
      cadBrepFrame: { width: 20, depth: 20, height: 15 } as WorkplaneShape["cadBrepFrame"],
      ...overrides,
    } as WorkplaneShape;
  }

  it("leaves a shape-locked revolve alone and tells an older revolve (no sketchOperation) by its settings (Antigravity on #2431)", () => {
    const scaled = { width: 40, depth: 40, height: 30 };
    expect(revolveBodyStretch(revolveBody({ ...scaled, shapeLocked: true }))).toBeNull();
    expect(sketchBodyStretch(revolveBody({ ...scaled, shapeLocked: true, sketchOperation: "extrude" }))).toBeNull();
    // A body from before `sketchOperation` was kept is a revolve when it has revolve settings, and no extrusion.
    expect(revolveBodyStretch(revolveBody({ ...scaled, sketchOperation: undefined }))).toEqual({ kind: "round", radiusScale: 2, heightScale: 2 });
    expect(sketchBodyStretch(revolveBody({ ...scaled, sketchOperation: undefined }))).toBeNull();
  });

  it("detects unscaled, uniformly scaled, independently scaled and oval-stretched revolves", () => {
    expect(revolveBodyStretch(revolveBody())).toBeNull();
    // 200% uniform scale on CAD and mesh-only bodies.
    expect(revolveBodyStretch(revolveBody({ width: 40, depth: 40, height: 30 }))).toEqual({
      kind: "round",
      radiusScale: 2,
      heightScale: 2,
    });
    expect(revolveBodyStretch(revolveBody({
      cadBrep: undefined,
      cadBrepFrame: undefined,
      importedMesh: { positions: [0, 0, 0], baseWidth: 20, baseDepth: 20, baseHeight: 15, triangleCount: 1, sourceFormat: "json" },
      width: 40,
      depth: 40,
      height: 30,
    }))).toEqual({ kind: "round", radiusScale: 2, heightScale: 2 });
    // Independent radial vs height scaling still produces an exact revolve sketch.
    expect(revolveBodyStretch(revolveBody({ width: 40, depth: 40, height: 22.5 }))).toEqual({
      kind: "round",
      radiusScale: 2,
      heightScale: 1.5,
    });
    // Uneven radial scaling (oval) cannot be kept in a 2D revolve sketch.
    expect(revolveBodyStretch(revolveBody({ width: 40, depth: 20, height: 15 }))).toEqual({
      kind: "unmatched",
      scaleX: 2,
      scaleZ: 1,
      heightScale: 1,
    });
  });

  it("skips treated/locked bodies in background rebuilds, while allowTreated unlocks Edit sketch scaling", () => {
    const treatedShapes: WorkplaneShape[] = [
      revolveBody({ width: 40, depth: 40, height: 30, edgeTreatments: [{ kind: "fillet", amount: 1, edgeCount: 1 }] }),
      revolveBody({ width: 40, depth: 40, height: 30, locked: true }),
      revolveBody({ width: 40, depth: 40, height: 30, surfaceTexture: { kind: "ribbed" } as WorkplaneShape["surfaceTexture"] }),
      revolveBody({ width: 40, depth: 40, height: 30, paint: [{ points: [[0, 0, 0]], color: "#ffffff", radius: 1 }] as WorkplaneShape["paint"] }),
      revolveBody({ width: 40, depth: 40, height: 30, extrudeTwist: 45 }),
    ];
    for (const candidate of treatedShapes) {
      expect(revolveBodyStretch(candidate)).toBeNull();
      expect(revolveBodyStretch(candidate, { allowTreated: true })).toEqual({ kind: "round", radiusScale: 2, heightScale: 2 });
    }
    const grouped = revolveBody({ width: 40, depth: 40, height: 30, groupedShapes: [revolveBody()] });
    expect(revolveBodyStretch(grouped)).toBeNull();
    expect(revolveBodyStretch(grouped, { allowTreated: true })).toBeNull();
  });

  it("handles stroked revolves (uniform within limits vs non-uniform or out-of-range)", () => {
    const stroked: SketchProfile = { ...ringProfile, stroke: { width: 2, align: "center", join: "miter", cap: "flat", edge: 0.5 } };
    expect(revolveBodyStretch(revolveBody({ sketchProfile: stroked, width: 40, depth: 40, height: 30 }))).toEqual({
      kind: "round",
      radiusScale: 2,
      heightScale: 2,
    });
    // Non-uniform radius vs height on a stroked revolve cannot keep uniform stroke thickness.
    expect(revolveBodyStretch(revolveBody({ sketchProfile: stroked, width: 40, depth: 40, height: 15 }))).toEqual({
      kind: "unmatched",
      scaleX: 2,
      scaleZ: 2,
      heightScale: 1,
    });
    // Exceeding stroke width bounds falls back to unmatched.
    const tooWide = { ...ringProfile, stroke: { width: MAX_SKETCH_STROKE_WIDTH / 2 + 10, align: "center" as const, join: "miter" as const, cap: "flat" as const } };
    expect(revolveBodyStretch(revolveBody({ sketchProfile: tooWide, width: 40, depth: 40, height: 30 }))?.kind).toBe("unmatched");
    const tooNarrow = { ...ringProfile, stroke: { width: MIN_SKETCH_STROKE_WIDTH, align: "center" as const, join: "miter" as const, cap: "flat" as const } };
    expect(revolveBodyStretch(revolveBody({ sketchProfile: tooNarrow, width: 10, depth: 10, height: 7.5 }))?.kind).toBe("unmatched");

    const scaled = scaledRevolveSketchProfile(stroked, 2, 2);
    expect(scaled.stroke).toEqual({ width: 4, align: "center", join: "miter", cap: "flat", edge: 1 });
  });

  it("scales helical pitch with heightScale and rejects pitch past MAX_SKETCH_REVOLVE_PITCH", () => {
    const helix = revolveBody({
      width: 40,
      depth: 40,
      height: 30,
      sketchRevolve: { startAngle: 0, sweepAngle: 720, sides: 64, quality: 6, pitch: 20 },
    });
    expect(revolveBodyStretch(helix)).toEqual({ kind: "round", radiusScale: 2, heightScale: 2 });
    expect(scaledRevolveSettings(helix.sketchRevolve, 2)?.pitch).toBe(40);
    expect(scaledRevolveSettings(revolveBody().sketchRevolve, 2)?.pitch).toBeUndefined();

    const overMaxPitch = revolveBody({
      width: 40,
      depth: 40,
      height: 30,
      sketchRevolve: { startAngle: 0, sweepAngle: 720, sides: 64, quality: 6, pitch: MAX_SKETCH_REVOLVE_PITCH / 2 + 1 },
    });
    expect(revolveBodyStretch(overMaxPitch)?.kind).toBe("unmatched");
  });

  it("scales about the revolution axis (x = 0) and anchors the profile bottom at maxZ", () => {
    const picture = { id: "img", name: "ref.png", dataUrl: "data:", mimeType: "image/png", pixelWidth: 100, pixelHeight: 50, x: -8, z: -10, width: 4, depth: 2 };
    const full: SketchProfile = {
      ...ringProfile,
      images: [picture],
      notes: [{ id: "n1", text: "wall", x: -5, z: -20 }],
    };
    const scaled = scaledRevolveSketchProfile(full, 2, 1.5);
    // Hollow ring inner/outer radii double cleanly about x = 0; bottom stays pinned at z = -5.
    expect(scaled.points.map((point) => [point.x, point.z])).toEqual([
      [-20, -27.5],
      [-10, -27.5],
      [-10, -5],
      [-20, -5],
    ]);
    expect(scaled.points[1].handleOut).toEqual({ x: -10, z: -20 });
    expect(scaled.points[2].handleIn).toEqual({ x: -12, z: -5 });
    expect(scaled.images?.[0]).toEqual({ ...picture, x: -16, z: -12.5, width: 8, depth: 3 });
    expect(scaled.notes).toEqual([{ id: "n1", text: "wall", x: -10, z: -27.5 }]);
    // Input profile was not mutated.
    expect(ringProfile.points[0]).toEqual({ id: "r1", x: -10, z: -20 });
  });

  it("keeps partial-sweep axis position and upright elevation turn exact after scaling", () => {
    const partial = revolveBody({
      width: 40,
      depth: 40,
      height: 30,
      sketchRevolve: { startAngle: 0, sweepAngle: 180, sides: 64, quality: 6 },
    });
    const scaled = scaledRevolveSketchProfile(ringProfile, 2, 2);
    const shift = revolveAxisShift(
      partial,
      { profile: ringProfile, settings: partial.sketchRevolve ?? {} },
      { profile: scaled, settings: partial.sketchRevolve ?? {} },
      2,
      2,
      1,
      1,
    );
    expect(shift.x).toBeCloseTo(0, 6);
    expect(shift.y).toBeCloseTo(0, 6);
    expect(shift.z).toBeCloseTo(0, 6);

    const beforeTurn = revolveEditVerticalTurn(partial.elevation ?? 0, -5);
    const afterTurn = revolveEditVerticalTurn(partial.elevation ?? 0, Math.max(...scaled.points.map((p) => p.z)));
    expect(afterTurn).toEqual(beforeTurn);
  });
});
