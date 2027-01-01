import { describe, expect, it } from "vitest";
import * as THREE from "three";
import Module from "manifold-3d";

import {
  cubicLoopArea,
  matchedLoftOutlines,
  smoothLoftLoops,
  smoothLoftVolume,
  smoothLoftWall,
  straightCubic,
  type LoftCubic,
  type LoftPoint,
} from "@/lib/sketchLoftThrough";
import {
  beakOutline,
  beakPocket,
  chainPieceFigures,
  chainPiecePrims,
  movedFigure,
} from "@/lib/energyChainShapes";
import { ENERGY_CHAIN_SIZES, energyChainSpec, type EnergyChainSize } from "@/lib/energyChain";
import { crossOutline, linearSectionPositions, roundOutline, type LinearSection } from "@/lib/linearRailMesh";
import { LINEAR_RAILS, linearCarriageSolids, linearRailSolids } from "@/lib/linearRails";
import { drawnSurface, normalsFromSurface } from "@/lib/drawnNormals";
import { jigsawLabelLoops, roomiestSpot } from "@/lib/jigsawNumbers";
import { LAYER_CHECK_TOUCH, layerPartsOf, layerPartSets } from "@/lib/layerCheckParts";
import { pointerIn, reachIn } from "@/lib/usePictureZoom";
import {
  BRAILLE_DEFAULTS,
  BRAILLE_LIMITS,
  BRAILLE_MAX_TEXT_LENGTH,
  BRAILLE_PLATE_MAX_SIZE,
  normalizeBraillePlateSize,
  normalizeBrailleText,
} from "@/lib/brailleLimits";
import { brailleLayout } from "@/lib/braille";
import { LATTICE_TOWER_DEFAULTS, LATTICE_TOWER_LIMITS } from "@/lib/latticeTowerLimits";
import { latticeTowerLayout } from "@/lib/latticeTower";
import { GRATING_PLATFORM_DEFAULTS, GRATING_PLATFORM_LIMITS } from "@/lib/gratingPlatformLimits";
import { gratingPlatformLayout } from "@/lib/gratingPlatform";
import { CAGED_LADDER_DEFAULTS, CAGED_LADDER_LIMITS } from "@/lib/cagedLadderLimits";
import { cagedLadderLayout } from "@/lib/cagedLadder";
import { HOUSE_ROOF_DEFAULTS, HOUSE_ROOF_LIMITS } from "@/lib/houseRoofLimits";
import { houseRoofSettings } from "@/lib/houseRoof";
import {
  MAX_PIPE_CLAMP_DIAMETER,
  MAX_PIPE_CLAMP_GAP,
  MAX_PIPE_CLAMP_PLAY,
  MAX_PIPE_CLAMP_SCREW_ROWS,
  MAX_PIPE_CLAMP_SLOT_DEPTH,
  MAX_PIPE_CLAMP_SLOT_PITCH,
  MAX_PIPE_CLAMP_SLOT_WIDTH,
  MAX_PIPE_CLAMP_SPACER_THICKNESS,
  MAX_PIPE_CLAMP_WALL,
  MIN_PIPE_CLAMP_DIAMETER,
  MIN_PIPE_CLAMP_GAP,
  MIN_PIPE_CLAMP_PLAY,
  MIN_PIPE_CLAMP_SCREW_ROWS,
  MIN_PIPE_CLAMP_SLOT_DEPTH,
  MIN_PIPE_CLAMP_SLOT_PITCH,
  MIN_PIPE_CLAMP_SLOT_WIDTH,
  MIN_PIPE_CLAMP_SPACER_THICKNESS,
  MIN_PIPE_CLAMP_WALL,
  PIPE_CLAMP_SCREW_SIZES,
  isPipeClampScrewSize,
} from "@/lib/pipeClampLimits";
import { pipeClampPlan } from "@/lib/pipeClampPlan";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t0 = Math.imul(a ^ (a >>> 15), 1 | a);
    t0 = (t0 + Math.imul(t0 ^ (t0 >>> 7), 61 | t0)) ^ t0;
    return ((t0 ^ (t0 >>> 14)) >>> 0) / 4294967296;
  };
}

function allFinite(val: unknown): boolean {
  if (typeof val === "number") return Number.isFinite(val);
  if (Array.isArray(val) || ArrayBuffer.isView(val)) {
    const arr = val as ArrayLike<unknown>;
    for (let i = 0; i < arr.length; i++) if (!allFinite(arr[i])) return false;
    return true;
  }
  if (val && typeof val === "object") {
    for (const v of Object.values(val)) if (!allFinite(v)) return false;
  }
  return true;
}

function regularPoly(n: number, rx: number, rz: number, rot = 0, reverse = false): LoftCubic[] {
  const pts: LoftPoint[] = Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return { x: Math.cos(a) * rx, z: Math.sin(a) * rz };
  });
  if (reverse) pts.reverse();
  return pts.map((p, i) => straightCubic(p, pts[(i + 1) % n]));
}

function checkClosedMesh(positions: number[]): { closed: boolean; volume: number } {
  const edges = new Map<string, number>();
  let volume6 = 0;
  const key = (x: number, y: number, z: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    volume6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    const ka = key(ax, ay, az), kb = key(bx, by, bz), kc = key(cx, cy, cz);
    for (const [u, v] of [[ka, kb], [kb, kc], [kc, ka]] as const) {
      if (u === v) continue;
      const fwd = `${u}->${v}`, rev = `${v}->${u}`;
      if ((edges.get(rev) ?? 0) > 0) edges.set(rev, edges.get(rev)! - 1);
      else edges.set(fwd, (edges.get(fwd) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  for (const count of edges.values()) openEdges += count;
  return { closed: openEdges === 0, volume: volume6 / 6 };
}

describe("GP51-11: direct laws and invariants for standalone modules", () => {
  it("sketchLoftThrough: preserves closure, exact volume, and stays finite on degenerate outlines", () => {
    // Analytical prism check: 3 identical squares of 10x10 over height 20 -> volume = 2000
    const sq = regularPoly(4, Math.SQRT2 * 5, Math.SQRT2 * 5, Math.PI / 4);
    const matchedPrism = matchedLoftOutlines([sq, sq, sq]);
    expect(smoothLoftVolume(smoothLoftLoops(matchedPrism, [0, 8, 20]), [0, 8, 20])).toBeCloseTo(2000, 5);

    // Random multi-level lofts with varying corner counts, rotations, and winding
    const rand = mulberry32(5111);
    for (let trial = 0; trial < 40; trial++) {
      const levels = 3 + (trial % 10);
      const heights = [0];
      for (let i = 1; i < levels; i++) heights.push(heights[i - 1] + (trial % 5 === 0 && i === 1 ? 0.01 : 2 + rand() * 15));
      const outlines = Array.from({ length: levels }, () => regularPoly(3 + Math.floor(rand() * 7), 4 + rand() * 15, 4 + rand() * 15, rand() * Math.PI * 2, rand() < 0.5));
      const matched = matchedLoftOutlines(outlines);
      expect(allFinite(matched)).toBe(true);
      const nPieces = matched[0].length;
      expect(matched.every((m) => m.length === nPieces)).toBe(true);
      const loopAt = smoothLoftLoops(matched, heights);
      const vol = smoothLoftVolume(loopAt, heights);
      expect(Number.isFinite(vol) && vol > 0).toBe(true);
      const wall = smoothLoftWall(matched, 0, heights);
      expect(allFinite(wall)).toBe(true);
    }

    // Degenerate zero-length outline must not produce NaN
    const zero: LoftPoint = { x: 0, z: 0 };
    const degen: LoftCubic[] = [straightCubic(zero, zero), straightCubic(zero, zero), straightCubic(zero, zero)];
    const dm = matchedLoftOutlines([degen, sq, sq]);
    expect(allFinite(dm)).toBe(true);
    expect(cubicLoopArea(degen)).toBe(0);
  });

  it("energyChainShapes: produces finite closed outlines and primitives across all sizes", () => {
    for (const size of ENERGY_CHAIN_SIZES as readonly EnergyChainSize[]) {
      const spec = energyChainSpec({ size, pinPlay: 0.2 });
      const beak = beakOutline(spec);
      expect(beak.top).toBeGreaterThanOrEqual(0);
      expect(beak.slant).toBeGreaterThanOrEqual(0);
      expect(beakPocket(spec).length).toBeGreaterThan(0);
      for (const piece of ["link", "start", "end"] as const) {
        const figs = chainPieceFigures(spec, piece, true);
        expect(allFinite(figs)).toBe(true);
        const shifted = movedFigure(figs.S0, 15);
        expect(allFinite(shifted)).toBe(true);
      }
      for (const piece of ["link", "start", "end", "door"] as const) {
        expect(allFinite(chainPiecePrims(spec, piece))).toBe(true);
      }
    }
  });

  it("linearRailMesh: builds closed positive-volume meshes for real rails, carriages, and custom bores", () => {
    for (const size of Object.keys(LINEAR_RAILS) as Array<keyof typeof LINEAR_RAILS>) {
      for (const solid of linearRailSolids({ size, length: 120, cut: false, clearance: 0.2 })) {
        if (solid.kind !== "section") continue;
        const pos = linearSectionPositions(solid);
        expect(allFinite(pos)).toBe(true);
        const res = checkClosedMesh(pos);
        expect(res.closed).toBe(true);
        expect(res.volume).toBeGreaterThan(0);
      }
      for (const solid of linearCarriageSolids({ size, type: "H", cut: false, clearance: 0.2 })) {
        if (solid.kind !== "section") continue;
        const pos = linearSectionPositions(solid);
        const res = checkClosedMesh(pos);
        expect(res.closed).toBe(true);
        expect(res.volume).toBeGreaterThan(0);
      }
    }
    const custom: LinearSection = {
      x0: -10,
      x1: 10,
      outline: [[-6, 0], [6, 0], [6, 8], [-6, 8]],
      upright: [{ x: 0, z: 0, steps: [{ diameter: 4, from: 8, to: 4 }, { diameter: 2, from: 4, to: 0 }] }],
      ends: [{ side: 1, outline: crossOutline(-2.5, 4, 2.5, 0.8), depth: 3 }, { side: -1, outline: roundOutline(2.5, 4, 2) }],
    };
    const res = checkClosedMesh(linearSectionPositions(custom));
    expect(res.closed).toBe(true);
    expect(res.volume).toBeGreaterThan(0);
  });

  it("drawnNormals: preserves smooth normals on matching faces and reports off-surface faces", () => {
    const cyl = new THREE.CylinderGeometry(8, 8, 20, 24);
    const mat = new THREE.Matrix4().makeTranslation(0, 10, 0);
    const surf = drawnSurface(cyl, mat);
    expect(surf).not.toBeNull();
    const target = cyl.toNonIndexed();
    target.applyMatrix4(mat);
    const lost = normalsFromSurface(target, surf!);
    expect(lost).toEqual([]);
    const normals = target.getAttribute("normal").array as Float32Array;
    expect(allFinite(normals)).toBe(true);
    for (let i = 0; i + 2 < normals.length; i += 3) {
      expect(Math.hypot(normals[i], normals[i + 1], normals[i + 2])).toBeCloseTo(1, 4);
    }
    // Far-away triangle should be reported in `lost`
    const far = new THREE.BufferGeometry();
    far.setAttribute("position", new THREE.BufferAttribute(new Float32Array([100, 100, 100, 105, 100, 100, 100, 105, 100]), 3));
    expect(normalsFromSurface(far, surf!)).toEqual([0]);
    cyl.dispose();
    target.dispose();
    far.dispose();
  });

  it("jigsawNumbers & layerCheckParts: Manifold invariants for label placement and part grouping", async () => {
    const runtime = await Module();
    runtime.setup();
    const made: { delete: () => void }[] = [];
    const keep = <T extends { delete?: () => void }>(v: T): T => { if (v.delete) made.push(v as { delete: () => void }); return v; };
    try {
      // jigsawNumbers
      const bigSq: [number, number][] = [[0, 0], [30, 0], [30, 30], [0, 30]];
      const spot = roomiestSpot([bigSq]);
      expect(spot).not.toBeNull();
      expect(spot!.room).toBeCloseTo(15, 0);
      const foot = keep(runtime.CrossSection.ofPolygons([bigSq]));
      const loops = jigsawLabelLoops(runtime, [bigSq], foot, 42);
      expect(loops && loops.length).toBeGreaterThan(0);
      expect(allFinite(loops)).toBe(true);
      const tinySq: [number, number][] = [[0, 0], [2, 0], [2, 2], [0, 2]];
      const tinyFoot = keep(runtime.CrossSection.ofPolygons([tinySq]));
      expect(jigsawLabelLoops(runtime, [tinySq], tinyFoot, 42)).toBeNull();

      // layerCheckParts: touching bodies merge, separated bodies stay distinct
      const a = keep(runtime.Manifold.cube([10, 10, 10], false));
      const bTouching = keep(runtime.Manifold.cube([10, 10, 10], false).translate([10 + LAYER_CHECK_TOUCH * 0.5, 0, 0]));
      const cApart = keep(runtime.Manifold.cube([10, 10, 10], false).translate([30, 0, 0]));
      const parts = layerPartsOf(runtime, [a, bTouching, cApart], [], [], keep);
      expect(parts).toHaveLength(2);
      const sets = layerPartSets(parts, 0.5);
      expect(sets).toHaveLength(1);
      // Stacked bodies with overlapping XY boxes must split into 2 sets
      const top = keep(runtime.Manifold.cube([10, 10, 10], false).translate([0, 0, 20]));
      const stacked = layerPartsOf(runtime, [a, top], [], [], keep);
      expect(stacked).toHaveLength(2);
      expect(layerPartSets(stacked, 0.5)).toHaveLength(2);
    } finally {
      made.forEach((m) => m.delete());
    }
  });

  it("usePictureZoom: pointerIn and reachIn handle null, valid, and singular CTMs safely", () => {
    expect(pointerIn(null, { clientX: 10, clientY: 20 })).toBeNull();
    expect(reachIn(null, 12)).toBe(12);
    const singularSvg = {
      getScreenCTM: () => ({ a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, inverse: () => { throw new Error("InvalidStateError"); } }),
    } as unknown as SVGSVGElement;
    expect(pointerIn(singularSvg, { clientX: 10, clientY: 20 })).toBeNull();
    expect(reachIn(singularSvg, 12)).toBe(12);
    const scaledSvg = {
      getScreenCTM: () => ({ a: 2, b: 0, c: 0, d: 2, e: 10, f: 20, inverse: () => ({ a: 0.5, b: 0, c: 0, d: 0.5, e: -5, f: -10 }) }),
    } as unknown as SVGSVGElement;
    expect(reachIn(scaledSvg, 12)).toBe(6);
  });

  it("all 6 *Limits.ts modules: defaults lie inside limits and extreme inputs stay finite", () => {
    const checkLimits = (defaults: Record<string, unknown>, limits: Record<string, { min: number; max: number }>) => {
      for (const [k, lim] of Object.entries(limits)) {
        expect(lim.min, `${k}.min`).toBeLessThan(lim.max);
        const def = defaults[k];
        if (typeof def === "number") {
          expect(def, `${k} default`).toBeGreaterThanOrEqual(lim.min);
          expect(def, `${k} default`).toBeLessThanOrEqual(lim.max);
        }
      }
    };
    checkLimits(BRAILLE_DEFAULTS, BRAILLE_LIMITS);
    checkLimits(LATTICE_TOWER_DEFAULTS, LATTICE_TOWER_LIMITS);
    checkLimits(GRATING_PLATFORM_DEFAULTS, GRATING_PLATFORM_LIMITS);
    checkLimits(CAGED_LADDER_DEFAULTS, CAGED_LADDER_LIMITS);
    checkLimits(HOUSE_ROOF_DEFAULTS, HOUSE_ROOF_LIMITS);

    expect(normalizeBrailleText("x".repeat(BRAILLE_MAX_TEXT_LENGTH + 50))).toHaveLength(BRAILLE_MAX_TEXT_LENGTH);
    expect(normalizeBraillePlateSize(-5)).toBeUndefined();
    expect(normalizeBraillePlateSize(BRAILLE_PLATE_MAX_SIZE + 500)).toBe(BRAILLE_PLATE_MAX_SIZE);
    expect(MIN_PIPE_CLAMP_DIAMETER).toBeLessThan(MAX_PIPE_CLAMP_DIAMETER);
    expect(MIN_PIPE_CLAMP_PLAY).toBeLessThan(MAX_PIPE_CLAMP_PLAY);
    expect(MIN_PIPE_CLAMP_WALL).toBeLessThan(MAX_PIPE_CLAMP_WALL);
    expect(MIN_PIPE_CLAMP_SCREW_ROWS).toBeLessThan(MAX_PIPE_CLAMP_SCREW_ROWS);
    expect(MIN_PIPE_CLAMP_GAP).toBeLessThan(MAX_PIPE_CLAMP_GAP);
    expect(MIN_PIPE_CLAMP_SPACER_THICKNESS).toBeLessThan(MAX_PIPE_CLAMP_SPACER_THICKNESS);
    expect(MIN_PIPE_CLAMP_SLOT_WIDTH).toBeLessThan(MAX_PIPE_CLAMP_SLOT_WIDTH);
    expect(MIN_PIPE_CLAMP_SLOT_PITCH).toBeLessThan(MAX_PIPE_CLAMP_SLOT_PITCH);
    expect(MIN_PIPE_CLAMP_SLOT_DEPTH).toBeLessThan(MAX_PIPE_CLAMP_SLOT_DEPTH);
    expect(PIPE_CLAMP_SCREW_SIZES.every(isPipeClampScrewSize)).toBe(true);
    expect(isPipeClampScrewSize("M99")).toBe(false);

    // Extreme / NaN inputs stay finite through every layout builder
    expect(allFinite(brailleLayout({ brailleDotDiameter: NaN, brailleDotHeight: -1, braillePlateThickness: 9999 }))).toBe(true);
    expect(allFinite(latticeTowerLayout({ towerFace: -10, towerHeight: 99999, towerLeg: NaN }))).toBe(true);
    expect(allFinite(gratingPlatformLayout({ platformLength: -5, platformWidth: 9999, platformBar: NaN }))).toBe(true);
    expect(allFinite(cagedLadderLayout(50, { ladderWidth: -1, ladderCageBars: 999, ladderRail: NaN }))).toBe(true);
    expect(allFinite(houseRoofSettings({ houseRoofPitch: 999, houseRoofLowerPitch: -5, houseRoofBreak: NaN }))).toBe(true);
    expect(allFinite(pipeClampPlan({ pipeClampDiameter: -5, pipeClampWall: 999, pipeClampGap: NaN, height: 20 }))).toBe(true);
  });

  it("userErrors: translates every user-facing error thrown by the audited exact-solid modules", () => {
    setLanguage("de");
    try {
      const expected = t("error.solidNotValid");
      const rawErrors = [
        "The picture frame is not a valid solid",
        "The panel scale has no height",
        "The panel scale arc could not be joined",
        "The panel scale has no solids",
        "The braille text has no dots and no plate",
        "The braille dots came out as no solid",
        "The braille plate came out as no solid",
        "The lattice tower came out as 2 solids",
      ];
      for (const raw of rawErrors) {
        expect(localizedError(raw), raw).toBe(expected);
      }
    } finally {
      setLanguage("en");
    }
  });
});
