import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BENT_TUBE_INNER_PROFILES, BENT_TUBE_PROFILES, profilePoints } from "@/lib/bentTubeGeometry";
import { tubeProfileInnerSize, tubeProfileRadii, tubeProfileWallLimits } from "@/lib/tubeProfile";
import { asDesignedRound, cadModifierProfileForShape, cadProfileForShapeKind } from "@/lib/cadProfileExtrusion";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { BentTubeProfile, WorkplaneShape } from "@/types/layerling";

/** Signed distance of a point inside a convex polygon (positive = inside), to its nearest edge line. */
function insideBy(polygon: Array<[number, number]>, [px, pz]: [number, number]) {
  let area = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const [ax, az] = polygon[i];
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    area += ax * bz - bx * az;
  }
  const sign = Math.sign(area);
  let least = Infinity;
  for (let i = 0; i < polygon.length; i += 1) {
    const [ax, az] = polygon[i];
    const [bx, bz] = polygon[(i + 1) % polygon.length];
    const length = Math.hypot(bx - ax, bz - az);
    least = Math.min(least, sign * ((bx - ax) * (pz - az) - (bz - az) * (px - ax)) / length);
  }
  return least;
}

function tube(fields: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "tube")!;
  return { ...makeShapeFromAsset(asset, 0, 0), ...fields } as WorkplaneShape;
}

function loopPoints(loop: { x: number; z: number; segments: Array<{ kind: string; x?: number; z?: number }> }): Array<[number, number]> {
  const points: Array<[number, number]> = [[loop.x, loop.z]];
  for (const segment of loop.segments) if (segment.kind === "line") points.push([segment.x!, segment.z!]);
  return points;
}

describe("round 34, 2.1: the walls are measured on the tube's own side count", () => {
  it("an octagon opening stays inside a 14-sided outline (report case)", () => {
    const radii = tubeProfileRadii("round", "octagon", 200, 0.2, 14);
    const outer = profilePoints("round", radii.outer, 14);
    const inner = profilePoints("octagon", radii.inner!, 14);
    const least = Math.min(...inner.map((point) => insideBy(outer, point)));
    expect(least).toBeGreaterThanOrEqual(0.2 - 1e-9);
  });

  it("no inner corner leaves the outline, for any side count, profile pair and wall", () => {
    for (const profile of BENT_TUBE_PROFILES) {
      for (const innerProfile of BENT_TUBE_INNER_PROFILES) {
        if (innerProfile === "none") continue;
        for (const sides of [12, 13, 14, 15, 17, 18, 30, 50, 95, 97, 120, 224]) {
          for (const size of [5, 20, 200]) {
            const limits = tubeProfileWallLimits(profile, innerProfile, size, sides);
            for (const wall of [limits.min, (limits.min + limits.max) / 2, limits.max]) {
              const radii = tubeProfileRadii(profile, innerProfile, size, wall, sides);
              const outer = profilePoints(profile, radii.outer, sides);
              const inner = profilePoints(innerProfile as BentTubeProfile, radii.inner!, sides);
              const least = Math.min(...inner.map((point) => insideBy(outer, point)));
              expect(least, `${profile}/${innerProfile} sides ${sides} size ${size} wall ${wall}`).toBeGreaterThan(-1e-9);
            }
          }
        }
      }
    }
  });

  it("round/round and same-profile walls do not depend on the side count", () => {
    expect(tubeProfileInnerSize("round", "round", 20, 2, 14)).toBeCloseTo(16, 12);
    expect(tubeProfileInnerSize("round", "round", 20, 2, 200)).toBeCloseTo(16, 12);
    expect(tubeProfileWallLimits("hexagon", "hexagon", 20, 14).max).toBeCloseTo(tubeProfileWallLimits("hexagon", "hexagon", 20, 64).max, 12);
  });
});

describe("round 34, 2.3: STEP writes the opening the display shows", () => {
  it("keeps a profiled tube's side count, and resets a plain tube's", () => {
    expect(asDesignedRound(tube({ sides: 16, bentTubeProfile: "round", bentTubeInnerProfile: "square" })).sides).toBe(16);
    expect(asDesignedRound(tube({ sides: 16 })).sides).toBeUndefined();
  });

  it("the square opening of a 16-sided round tube is as wide in STEP as on screen", () => {
    const shape = tube({ width: 20, depth: 20, height: 10, sides: 16, bevel: 2, bentTubeProfile: "round", bentTubeInnerProfile: "square" });
    const across = (loops: ReturnType<typeof cadProfileForShapeKind>) => {
      const inner = loopPoints(loops!.loops[1] as never);
      return 2 * Math.max(...inner.map(([x]) => Math.abs(x)));
    };
    const shown = across(cadProfileForShapeKind(shape));
    const written = across(cadProfileForShapeKind(asDesignedRound(shape), true));
    expect(shown).toBeCloseTo(11.042, 3);
    expect(written).toBeCloseTo(shown, 9);
    // The outline itself is written round (one arc), as STEP always did.
    const outer = cadProfileForShapeKind(asDesignedRound(shape), true)!.loops[0] as { segments: Array<{ kind: string }> };
    expect(outer.segments.every((segment) => segment.kind !== "line")).toBe(true);
  });
});

describe("round 34, 18: a chamfered knurl twisted about a pivot of its own keeps its mesh", () => {
  const knurl = () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "knurl")!;
    return makeShapeFromAsset(asset, 0, 0) as WorkplaneShape;
  };

  it("twisted about the middle it still gets its exact loft", () => {
    const shape = { ...knurl(), extrudeTwist: 30 };
    const part = cadModifierProfileForShape(shape);
    expect(part?.capChamfer).toBeTruthy();
  });

  it("twisted about a pivot off the middle it does not", () => {
    const shape = { ...knurl(), extrudeTwist: 30, rotationPivot: [0.3, 0.5, 0.2] as [number, number, number] };
    expect(cadModifierProfileForShape(shape)).toBeNull();
  });
});

describe("round 34, 19: the geometry worker waits for Manifold before building display meshes", () => {
  it("awaits the runtime for every task but file reads and forgets", () => {
    const source = readFileSync("apps/web/src/workers/geometry.worker.ts", "utf8");
    expect(source).toContain('const MANIFOLD_FREE_TASKS = new Set<GeometryWorkerRequest["task"]>(["stl", "obj", "step", "simplifyForget", "moldCheckForget", "partColors"]);');
    expect(source).toContain("if (!MANIFOLD_FREE_TASKS.has(request.task)) await getManifoldRuntime().catch(() => null);");
    // The colours of a cut group's faces are found from surfaces the page has built: no body is built for them there.
    const partColors = readFileSync("apps/web/src/lib/partColorFaces.ts", "utf8") + readFileSync("apps/web/src/lib/partColorCover.ts", "utf8");
    expect([...new Set([...partColors.matchAll(/from "([^"]+)"/g)].map((match) => match[1]))].sort()).toEqual(["@/lib/partColorCover", "three", "three-mesh-bvh"]);
  });
});
