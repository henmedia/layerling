import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeFromCadMesh, sketchProfileLeftOfAxis, sketchRebuildSnap } from "@/lib/editorSketchCad";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { addLineIntersectionPoints } from "@/lib/sketchPointRefinement";
import { sketchBodyAnchor, sketchPoseOf, sketchToWorldMatrix } from "@/lib/sketchPlacement";
import { movingSelectionCentre, sketchSnapPoints } from "@/lib/sketchSnapPoints";
import { scaledRevolveSketchProfile, stretchedSketchProfile } from "@/lib/sketchResize";
import { findSketchOutlineIntersection } from "@/lib/sketchProfileValidation";
import { sketchNoteFrame } from "@/lib/sketchNotes";
import { lockBadgeSpot } from "@/lib/sketchHandleSpots";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/* Antigravity round 31, fork E: sketch. */

/** A wavy outline of `count` curves, enough samples to overflow Math.min(...list). */
function manyCurves(count: number): SketchProfile {
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;
    const x = Math.cos(angle) * 100;
    const z = Math.sin(angle) * 100;
    return { id: `p${index}`, x, z, handleIn: { x: x - 0.01, z }, handleOut: { x: x + 0.01, z } };
  });
  const segments = points.map((point, index) => ({ id: `s${index}`, startId: point.id, endId: points[(index + 1) % count].id, kind: "bezier" as const }));
  return { points, segments };
}

const square = (cx: number, cz: number, w: number, d: number): SketchProfile => {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  return {
    points: corners.map(([sx, sz], index) => ({ id: `p${index}`, x: cx + (sx * w) / 2, z: cz + (sz * d) / 2 })),
    segments: corners.map((_, index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
  };
};

/** A box mesh between the given bounds. */
function box(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) {
  const corners = [
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
    [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
  ];
  const faces = [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  return { positions: new Float32Array(corners.flat()), normals: new Float32Array(0), indices: new Uint32Array(faces.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])) };
}

describe("28: no Math.min(...list) on large sketches, and snap middles per path", () => {
  const large = manyCurves(9000);

  it("finds the middle of a sketch with 9000 curves", () => {
    expect(() => movingSelectionCentre(large, large.points)).not.toThrow();
    const centre = movingSelectionCentre(large, large.points)!;
    expect(centre.x).toBeCloseTo(0, 3);
    expect(centre.z).toBeCloseTo(0, 3);
  });

  it("lists snap points of such a sketch", () => {
    expect(() => sketchSnapPoints(large)).not.toThrow();
  });

  it("moves an outline of 200,000 points left of the axis", () => {
    const points = Array.from({ length: 200_000 }, (_, index) => ({ id: `p${index}`, x: index / 1000, z: (index % 7) }));
    const moved = sketchProfileLeftOfAxis({ points, segments: [] });
    expect(Math.max(...moved.points.slice(-10).map((point) => point.x))).toBeCloseTo(0, 9);
  });

  it("anchors a body on an outline of 200,000 points", () => {
    const points = Array.from({ length: 200_000 }, (_, index) => ({ id: `p${index}`, x: index / 1000, z: -(index / 2000) }));
    const anchor = sketchBodyAnchor({ id: "b", name: "B", kind: "mesh", color: "#fff", x: 0, z: 0, rotation: 0, width: 1, depth: 1, height: 1, size: 1, sketchProfile: { points, segments: [] } });
    expect(anchor.x).toBeCloseTo(99.9995, 6);
    expect(anchor.z).toBeCloseTo(-49.99975, 6);
  });
});

describe("29: line crossings are found with a sweep, as before", () => {
  it("splits two crossing lines once, and leaves lines apart alone", () => {
    let next = 0;
    const id = (prefix: string) => `${prefix}-${(next += 1)}`;
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 10 },
        { id: "c", x: 0, z: 10 }, { id: "d", x: 10, z: 0 },
        { id: "e", x: 50, z: 50 }, { id: "f", x: 60, z: 50 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
        { id: "s3", startId: "e", endId: "f", kind: "line" },
      ],
    };
    const out = addLineIntersectionPoints(profile, id);
    expect(out.points).toHaveLength(7);
    expect(out.points[6]).toMatchObject({ x: 5, z: 5 });
    expect(out.segments).toHaveLength(5);
  });
});

describe("30.1: a body standing upright, turned past 90° about the vertical, opens upright", () => {
  const body: WorkplaneShape = {
    id: "svg", name: "S", kind: "mesh", color: "#2bbbef", x: 10, z: 20, elevation: 0, rotation: 120,
    width: 20, depth: 10, height: 4, size: 20,
    sketchProfile: square(100, 40, 20, 10),
    sketchOperation: "extrude",
    cadBrep: "exact body",
    cadBrepFrame: { x: 100, z: 40, elevation: 0, width: 20, depth: 10, height: 4 },
  };
  const toWorld = sketchToWorldMatrix(body);
  const positions: number[] = [];
  for (const y of [0, body.height]) {
    for (const point of body.sketchProfile!.points) {
      const world = new THREE.Vector3(point.x, y, point.z).applyMatrix4(toWorld);
      positions.push(world.x, world.y, world.z);
    }
  }
  const indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
  const baked = shapeFromCadMesh(body, new Float32Array(positions), new Float32Array(0), new Uint32Array(indices), "chamfered")!;

  it("comes back as a turn of 120° about the vertical only", () => {
    const posed = sketchPoseOf(baked);
    expect(posed.rotation).toBeCloseTo(120, 6);
    expect(posed.rotationX).toBe(0);
    expect(posed.rotationZ).toBe(0);
    sketchToWorldMatrix(posed).elements.forEach((value, index) => expect(value).toBeCloseTo(toWorld.elements[index], 6));
  });
});

describe("31.1: a sketch body keeps the size it had only where it still is that body", () => {
  const deflection = { linear: 0.05, angular: 0.16 };

  it("a new body 1.06 mm wide is not squeezed to the 1 mm stand-in", () => {
    const facets = box(-0.53, 0.53, 2, 3, 0, 5);
    const stand: WorkplaneShape = { id: "n", name: "N", kind: "mesh", color: "#fff", x: 0, z: 0, size: 1, width: 1, depth: 1, height: 5, rotation: 0 };
    const built = shapeFromCadMesh(stand, facets.positions, facets.normals, facets.indices, "b", deflection, sketchRebuildSnap(square(0, 2.5, 1.06, 1), null, 5))!;
    expect(built.width).toBeCloseTo(1.06, 6);
    expect(built.z).toBeCloseTo(2.5, 6);
    expect(built.height).toBe(5);
  });

  it("an edit that widens the outline by 0.08 mm is kept, an unchanged axis still snaps", () => {
    const existing: WorkplaneShape = {
      id: "e", name: "E", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 10, height: 5, size: 20,
      sketchProfile: square(0, 0, 20, 10),
    };
    const edited = square(0.04, 0, 20.08, 10);
    // Facets a hair short in z, as on a round side.
    const facets = box(-10, 10.08, -4.999, 4.999, 0, 5);
    const built = shapeFromCadMesh(existing, facets.positions, facets.normals, facets.indices, "b", deflection, sketchRebuildSnap(edited, existing, 5))!;
    expect(built.width).toBeCloseTo(20.08, 6);
    expect(built.depth).toBe(10);
    expect(built.height).toBe(5);
  });

  it("an outline left as it was keeps snapping on every axis", () => {
    const existing: WorkplaneShape = {
      id: "e", name: "E", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 10, height: 5, size: 20,
      sketchProfile: square(0, 0, 20, 10),
    };
    expect(sketchRebuildSnap(square(0, 0, 20, 10), existing, 5)).toEqual({ x: true, y: true, z: true });
    expect(sketchRebuildSnap(square(0, 0, 20, 10), existing, 5.05)).toEqual({ x: true, y: false, z: true });
    expect(sketchRebuildSnap({ ...square(0, 0, 20, 10), stroke: { width: 1, align: "center" } } as SketchProfile, existing, 5)).toEqual({ x: false, y: false, z: false });
  });
});

describe("31.3: a curve drawn together to a spot is dropped like a side of no length", () => {
  it("the outline closes without it", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: 0, z: 0 } },
        { id: "a2", x: 0.00001, z: 0, handleIn: { x: 0.00001, z: 0 } },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 10, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "a2", kind: "bezier" },
        { id: "s1", startId: "a2", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "a", kind: "line" },
      ],
    };
    const paths = orderedCadSketchPaths(profile);
    expect(paths).toHaveLength(1);
    expect(paths[0].closed).toBe(true);
    expect(paths[0].steps).toHaveLength(3);
  });

  it("keeps a curve whose ends meet but whose handles reach out (a loop)", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, handleOut: { x: -5, z: -5 } },
        { id: "a2", x: 0.00001, z: 0, handleIn: { x: 5, z: -5 } },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 10, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "a2", kind: "bezier" },
        { id: "s1", startId: "a2", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "a", kind: "line" },
      ],
    };
    const paths = orderedCadSketchPaths(profile);
    expect(paths).toHaveLength(1);
    expect(paths[0].steps).toHaveLength(4);
  });
});

describe("28 follow-up: remaining sketch bounds helpers avoid argument-spread stack limits", () => {
  it("stretches, scales, validates, frames notes, and places lock badges above 130,000 points", () => {
    const count = 135_000;
    const points = Array.from({ length: count }, (_, index) => ({
      id: `p${index}`,
      x: index % 2 === 0 ? -25 : 25,
      z: index < count / 2 ? -10 : 30,
    }));
    const profile: SketchProfile = { points, segments: [] };
    const stretched = stretchedSketchProfile(profile, 2, 0.5);
    expect(stretched.points[0].x).toBe(-50);
    expect(stretched.points[1].x).toBe(50);
    expect(stretched.points[0].z).toBe(0);
    expect(stretched.points[count - 1].z).toBe(20);

    const revolved = scaledRevolveSketchProfile(profile, 2, 3);
    expect(revolved.points[0].z).toBe(-90);
    expect(revolved.points[count - 1].z).toBe(30);

    const body: WorkplaneShape = {
      id: "r", name: "R", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, width: 50, depth: 50, height: 40, size: 50,
    };
    const frame = sketchNoteFrame(body, "revolve", profile);
    expect(frame.kind === "revolve" && frame.middle).toBe(10);

    const badge = lockBadgeSpot({ x: -20, z: -5 }, points, { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }, 2);
    expect(badge).toEqual({ x: -18, z: -3 });

    const bigRing = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 10, y: 0 },
      ...Array.from({ length: count }, (_, index) => ({ x: 20 + index * 0.001, y: (index % 2) * 0.1 })),
    ];
    expect(findSketchOutlineIntersection([bigRing])).not.toBeNull();
  });
});
