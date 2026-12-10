import { describe, expect, it } from "vitest";
import { BENT_TUBE_INNER_PROFILES, BENT_TUBE_PROFILES } from "@/lib/bentTubeGeometry";
import {
  createProfiledTubeGeometry,
  tubeProfileFootprint,
  tubeProfileHasRoundCurve,
  tubeProfileInnerSize,
  tubeProfileIsRegular,
  tubeProfileSize,
  tubeProfileWallForInnerSize,
  tubeProfileWallLimits,
  tubeProfilesOf,
  tubeUsesProfiledGeometry,
} from "@/lib/tubeProfile";
import { splitBoreTube } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function meshStats(geometry: ReturnType<typeof createProfiledTubeGeometry>) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const directed = new Map<string, number>();
  const key = (v: number) => `${Math.round(pos.getX(v) * 1e4)},${Math.round(pos.getY(v) * 1e4)},${Math.round(pos.getZ(v) * 1e4)}`;
  let volume = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    minX = Math.min(minX, pos.getX(i));
    maxX = Math.max(maxX, pos.getX(i));
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
    minZ = Math.min(minZ, pos.getZ(i));
    maxZ = Math.max(maxZ, pos.getZ(i));
  }
  for (let t = 0; t < triCount; t += 1) {
    const a = idx ? idx.getX(t * 3) : t * 3;
    const b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
    const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
    const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
    const ka = key(a), kb = key(b), kc = key(c);
    for (const [u, v] of [[ka, kb], [kb, kc], [kc, ka]]) {
      const edge = `${u}->${v}`;
      directed.set(edge, (directed.get(edge) ?? 0) + 1);
    }
  }
  let unmatched = 0;
  for (const [edge, count] of directed) {
    const [u, v] = edge.split("->");
    if (count !== 1 || directed.get(`${v}->${u}`) !== 1) unmatched += 1;
  }
  return { volume, closed: unmatched === 0, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
}

describe("straight tube profiles (Discussion #2556)", () => {
  it("defaults to round/round and leaves existing tubes unchanged", () => {
    expect(tubeProfilesOf({})).toEqual({ profile: "round", innerProfile: "round" });
    expect(tubeUsesProfiledGeometry({})).toBe(false);
    expect(tubeUsesProfiledGeometry({ bentTubeProfile: "round", bentTubeInnerProfile: "round" })).toBe(false);
    expect(tubeUsesProfiledGeometry({ bentTubeProfile: "hexagon" })).toBe(true);
    expect(tubeUsesProfiledGeometry({ bentTubeInnerProfile: "none" })).toBe(true);
    // The flat rectangle is the bent tube's (cable channel slot); a straight tube is a square one stretched by its box.
    expect(tubeProfilesOf({ bentTubeProfile: "rectangle" })).toEqual({ profile: "square", innerProfile: "round" });
  });

  it("measures hexagon width across flats and matches inner diameter / wall round-trip", () => {
    const box = tubeProfileFootprint("hexagon", 12);
    expect(box.depth).toBeCloseTo(12, 6);
    expect(box.width).toBeCloseTo(12 / Math.cos(Math.PI / 6), 6);
    expect(tubeProfileIsRegular("hexagon", box.width, box.depth)).toBe(true);
    expect(tubeProfileSize("hexagon", box.width, box.depth)).toBeCloseTo(12, 6);

    // Hexagon 12 mm across flats with a 6 mm round hole (brass insert) -> 3 mm minimum wall.
    const wall = tubeProfileWallForInnerSize("hexagon", "round", 12, 6, 64);
    expect(wall).toBeCloseTo(3, 6);
    expect(tubeProfileInnerSize("hexagon", "round", 12, wall, 64)).toBeCloseTo(6, 6);

    // Wall limits clamp safely.
    const limits = tubeProfileWallLimits("hexagon", "round", 12, 64);
    expect(limits.min).toBeCloseTo(0.2, 6);
    expect(limits.max).toBeCloseTo(5.9, 6);
  });

  it("reports round curve presence accurately so sides are hidden only when both profiles are polygonal/solid", () => {
    expect(tubeProfileHasRoundCurve("hexagon", "round")).toBe(true);
    expect(tubeProfileHasRoundCurve("round", "none")).toBe(true);
    expect(tubeProfileHasRoundCurve("hexagon", "hexagon")).toBe(false);
    expect(tubeProfileHasRoundCurve("square", "none")).toBe(false);
  });

  it("builds a closed, outward-facing watertight mesh for every outer/inner profile combination", () => {
    for (const profile of BENT_TUBE_PROFILES) {
      for (const innerProfile of BENT_TUBE_INNER_PROFILES) {
        if (profile === "round" && innerProfile === "round") continue;
        const box = tubeProfileFootprint(profile, 16);
        const geometry = createProfiledTubeGeometry(box.width, 20, box.depth, 2.5, 48, profile, innerProfile);
        const stats = meshStats(geometry);
        expect(stats.closed, `${profile}/${innerProfile} watertight`).toBe(true);
        expect(stats.volume, `${profile}/${innerProfile} positive volume`).toBeGreaterThan(0);
        // For round profiles, profilePoints offsets vertices by PI/sides so flats sit at size * cos(PI/sides).
        const tol = profile === "round" ? 1 : 3;
        expect(stats.width, `${profile}/${innerProfile} width`).toBeCloseTo(box.width, tol);
        expect(stats.depth, `${profile}/${innerProfile} depth`).toBeCloseTo(box.depth, tol);
        expect(stats.height, `${profile}/${innerProfile} height`).toBeCloseTo(20, 4);
      }
    }
  });

  it("splits bore hole for profiled tubes and skips splitting when solid", () => {
    const tubeAsset = toolbarShapeAssets.find((a) => a.kind === "tube")!;
    const hexRound = makeShapeFromAsset(tubeAsset, undefined, { bentTubeProfile: "hexagon", bentTubeInnerProfile: "round", bevel: 3, tubeBoreHole: true });
    const parts = splitBoreTube(hexRound);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({ bentTubeProfile: "hexagon", bentTubeInnerProfile: "none" });
    expect(parts[1]).toMatchObject({ hole: true, bentTubeProfile: "round", bentTubeInnerProfile: "none" });

    const solid: WorkplaneShape = { ...hexRound, bentTubeInnerProfile: "none" };
    expect(splitBoreTube(solid)).toHaveLength(1);
  });
});
