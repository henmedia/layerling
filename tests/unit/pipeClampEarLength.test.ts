import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  DEFAULT_PIPE_CLAMP_EAR_LENGTH,
  MAX_PIPE_CLAMP_EAR_LENGTH,
  PIPE_CLAMP_EAR_EDGE_MARGIN,
  PIPE_CLAMP_SCREW_SIZES,
  createPipeClampGeometry,
  normalizePipeClampEarLength,
  pipeClampMesh,
  pipeClampPlan,
  validatePipeClampMcpParams,
  type PipeClampFields,
} from "@/lib/pipeClamp";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeAnchorPointForFrame, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
// @ts-expect-error - plain JS MCP helper module
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

/* Pipe clamp ear length (Discussion #3176): longer ears for washers, keeping the hole centred. */

const SIDES = 64;

function geometryVolume(geom: THREE.BufferGeometry) {
  const pos = geom.getAttribute("position");
  const idx = geom.index;
  let vol = 0;
  const n = idx ? idx.count : pos.count;
  for (let i = 0; i < n; i += 3) {
    const a = idx ? idx.getX(i) : i;
    const b = idx ? idx.getX(i + 1) : i + 1;
    const c = idx ? idx.getX(i + 2) : i + 2;
    const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
    const bx = pos.getX(b), by = pos.getY(b), bz = pos.getZ(b);
    const cx = pos.getX(c), cy = pos.getY(c), cz = pos.getZ(c);
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return Math.abs(vol);
}

function expectClosedMeshWithBox(fields: PipeClampFields, label: string) {
  const plan = pipeClampPlan(fields);
  if (!plan.double) {
    const { mesh } = pipeClampMesh(fields, SIDES);
    mesh.orient();
    expect(mesh.volume(), `${label} volume`).toBeGreaterThan(0);
    const counts = new Map<string, number>();
    const I = mesh.indices;
    for (let t = 0; t < I.length; t += 3) {
      for (let e = 0; e < 3; e += 1) {
        const key = `${I[t + e]}->${I[t + ((e + 1) % 3)]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    let unmatched = 0;
    for (const [edge, count] of counts) {
      const [a, b] = edge.split("->");
      if (count !== 1 || counts.get(`${b}->${a}`) !== 1) unmatched += 1;
    }
    expect(unmatched, `${label} unmatched directed edges`).toBe(0);
  }
  const geom = createPipeClampGeometry(fields, SIDES);
  geom.computeBoundingBox();
  const box = geom.boundingBox!;
  expect(box.min.y, `${label} min.y`).toBeCloseTo(0, 4);
  expect(box.max.y, `${label} max.y`).toBeCloseTo(plan.height, 4);
  expect(Math.abs((box.max.x - box.min.x) - plan.width), `${label} width`).toBeLessThan(Math.max(0.15, plan.width * 0.002));
  expect(Math.abs((box.max.z - box.min.z) - plan.depth), `${label} depth`).toBeLessThan(Math.max(0.15, plan.depth * 0.002));
  geom.dispose();
  return plan;
}

function newClamp(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((item) => item.kind === "pipeClamp")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "clamp-1", ...extra } as WorkplaneShape);
}

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("pipeClampEarLength: unchanged baseline from commit 8af21b4be4", () => {
  // Fixed baseline numbers recorded directly on commit 8af21b4be4 before adding pipeClampEarLength.
  const BASELINE: Array<{
    name: string;
    fields: PipeClampFields;
    zScrew: number;
    earOuterZ: number;
    rings: Array<{ zScrew: number; earOuterZ: number }>;
    width: number;
    depth: number;
    height: number;
    volume: number;
  }> = [
    { name: "onePiece default", fields: {}, zScrew: 21.47239199200323, earOuterZ: 27.74478398400646, rings: [{ zScrew: 21.47239199200323, earOuterZ: 27.74478398400646 }], width: 33.4, depth: 44.445, height: 12, volume: 5635.97457 },
    { name: "twoHalves default", fields: { pipeClampParts: "twoHalves" }, zScrew: 21.47239199200323, earOuterZ: 27.74478398400646, rings: [{ zScrew: 21.47239199200323, earOuterZ: 27.74478398400646 }], width: 33.4, depth: 55.49, height: 12, volume: 6845.654497 },
    { name: "strap default", fields: { pipeClampParts: "strap" }, zScrew: 21.2, earOuterZ: 27.2, rings: [{ zScrew: 21.2, earOuterZ: 27.2 }], width: 29.4, depth: 54.4, height: 12, volume: 4542.439873 },
    { name: "strap singleEar", fields: { pipeClampParts: "strap", pipeClampSingleEar: true }, zScrew: 21.2, earOuterZ: 27.2, rings: [{ zScrew: 21.2, earOuterZ: 27.2 }], width: 29.4, depth: 43.9, height: 12, volume: 3987.394244 },
    { name: "strap spacer", fields: { pipeClampParts: "strap", pipeClampSpacer: true, pipeClampSpacerThickness: 5 }, zScrew: 21.2, earOuterZ: 27.2, rings: [{ zScrew: 21.2, earOuterZ: 27.2 }], width: 38.4, depth: 54.4, height: 12, volume: 7648.416712 },
    { name: "pClip default", fields: { pipeClampParts: "pClip" }, zScrew: 21.2, earOuterZ: 27.2, rings: [{ zScrew: 21.2, earOuterZ: 27.2 }], width: 33.4, depth: 43.9, height: 12, volume: 5482.261492 },
    { name: "onePiece head only", fields: { pipeClampSinkHead: true, pipeClampNutPocket: false }, zScrew: 21.2, earOuterZ: 27.2, rings: [{ zScrew: 21.2, earOuterZ: 27.2 }], width: 33.4, depth: 43.9, height: 12, volume: 5666.132196 },
    { name: "onePiece nut only", fields: { pipeClampSinkHead: false, pipeClampNutPocket: true }, zScrew: 21.47239199200323, earOuterZ: 27.74478398400646, rings: [{ zScrew: 21.47239199200323, earOuterZ: 27.74478398400646 }], width: 33.4, depth: 44.445, height: 12, volume: 5565.398427 },
    { name: "onePiece plain holes", fields: { pipeClampSinkHead: false, pipeClampNutPocket: false }, zScrew: 19.45, earOuterZ: 23.7, rings: [{ zScrew: 19.45, earOuterZ: 23.7 }], width: 33.4, depth: 40.4, height: 12, volume: 4869.081596 },
    { name: "double onePiece", fields: { pipeClampDiameter: 25, pipeClampDiameter2: 18, pipeClampScrewSize: "M5", height: 15 }, zScrew: 22.2, earOuterZ: 29.2, rings: [{ zScrew: 22.2, earOuterZ: 29.2 }, { zScrew: 18.7, earOuterZ: 25.7 }], width: 33.4, depth: 80.8, height: 15, volume: 13187.005391 },
    { name: "double twoHalves", fields: { pipeClampParts: "twoHalves", pipeClampDiameter: 25, pipeClampDiameter2: 18, pipeClampScrewSize: "M5", height: 15 }, zScrew: 22.2, earOuterZ: 29.2, rings: [{ zScrew: 22.2, earOuterZ: 29.2 }, { zScrew: 18.7, earOuterZ: 25.7 }], width: 33.4, depth: 80.8, height: 15, volume: 13003.059826 },
    { name: "thin wall M8", fields: { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampScrewSize: "M8", height: 20 }, zScrew: 11.736493607140986, earOuterZ: 21.47298721428197, rings: [{ zScrew: 11.736493607140986, earOuterZ: 21.47298721428197 }], width: 23.8, depth: 24.673, height: 20, volume: 6655.290565 },
  ];

  it("matches every pinned plan, box and mesh volume both without the field and with 0", () => {
    for (const entry of BASELINE) {
      for (const variant of [entry.fields, { ...entry.fields, pipeClampEarLength: 0 }] as const) {
        const plan = pipeClampPlan(variant);
        expect(plan.zScrew, entry.name).toBe(entry.zScrew);
        expect(plan.earOuterZ, entry.name).toBe(entry.earOuterZ);
        expect(plan.width, entry.name).toBe(entry.width);
        expect(plan.depth, entry.name).toBe(entry.depth);
        expect(plan.height, entry.name).toBe(entry.height);
        expect(plan.earLength, entry.name).toBe(plan.minEarLength);
        expect(plan.rings.map((r) => ({ zScrew: r.zScrew, earOuterZ: r.earOuterZ })), entry.name).toEqual(entry.rings);

        const geom = createPipeClampGeometry(variant, SIDES);
        const vol = plan.double
          ? geometryVolume(geom)
          : (() => {
              const m = pipeClampMesh(variant, SIDES).mesh;
              m.orient();
              return m.volume();
            })();
        geom.dispose();
        expect(vol, `${entry.name} volume`).toBeCloseTo(entry.volume, 4);
      }
    }
  });
});

describe("pipeClampEarLength: geometry laws across all screw sizes, pockets and walls", () => {
  it("starts continuously at minEarLength, centres the hole from 2r + 4 on, and never gives less room than today", () => {
    const pocketChoices = [
      { pipeClampSinkHead: true, pipeClampNutPocket: true },
      { pipeClampSinkHead: true, pipeClampNutPocket: false },
      { pipeClampSinkHead: false, pipeClampNutPocket: true },
      { pipeClampSinkHead: false, pipeClampNutPocket: false },
    ];
    const walls = [1.2, 1.4, 1.5, 4, 20];

    for (const screwSize of PIPE_CLAMP_SCREW_SIZES) {
      for (const pockets of pocketChoices) {
        for (const wall of walls) {
          const base: PipeClampFields = { pipeClampDiameter: 20, pipeClampWall: wall, pipeClampScrewSize: screwSize, ...pockets, height: 25 };
          const auto = pipeClampPlan(base);
          const r = Math.max(
            auto.fastener.shaft / 2,
            auto.sinkHead ? auto.fastener.headDiameter / 2 : 0,
            auto.nutPocket ? auto.fastener.nutAcrossCorners / 2 : 0,
          );
          const autoRingRoom = auto.zScrew - r - auto.rOut;
          const autoEndRoom = auto.earOuterZ - (auto.zScrew + r);

          // Asked below or equal to minEarLength builds exactly today's body.
          const below = pipeClampPlan({ ...base, pipeClampEarLength: auto.minEarLength * 0.5 });
          const atMin = pipeClampPlan({ ...base, pipeClampEarLength: auto.minEarLength });
          expect(below.zScrew).toBe(auto.zScrew);
          expect(below.earOuterZ).toBe(auto.earOuterZ);
          expect(atMin.zScrew).toBe(auto.zScrew);
          expect(atMin.earOuterZ).toBe(auto.earOuterZ);

          // Continuity right above minEarLength (no jump).
          const eps = 1e-4;
          const justAbove = pipeClampPlan({ ...base, pipeClampEarLength: auto.minEarLength + eps });
          expect(Math.abs(justAbove.zScrew - auto.zScrew)).toBeLessThan(eps * 2);
          expect(Math.abs(justAbove.earOuterZ - auto.earOuterZ)).toBeLessThan(eps * 2);

          // Monotonic & never closer to the ring or the outer end than today; centred from 2r + 4 on.
          let prevScrew = auto.zScrew;
          let prevEnd = auto.earOuterZ;
          const midThreshold = 2 * r + 2 * PIPE_CLAMP_EAR_EDGE_MARGIN;
          for (const extra of [0.25, 0.75, 1.5, 2, 5, 15, 40]) {
            const asked = Math.min(MAX_PIPE_CLAMP_EAR_LENGTH, auto.minEarLength + extra);
            const plan = pipeClampPlan({ ...base, pipeClampEarLength: asked });
            expect(plan.earLength).toBeCloseTo(asked, 9);
            expect(plan.earOuterZ).toBeCloseTo(plan.rOut + asked, 9);
            expect(plan.zScrew).toBeGreaterThanOrEqual(prevScrew - 1e-12);
            expect(plan.earOuterZ).toBeGreaterThan(prevEnd - 1e-12);
            // Never less room to the ring or the outer end than today.
            expect(plan.zScrew - r - plan.rOut).toBeGreaterThanOrEqual(autoRingRoom - 1e-12);
            expect(plan.earOuterZ - (plan.zScrew + r)).toBeGreaterThanOrEqual(autoEndRoom - 1e-12);
            // Strictly centred once length >= 2r + 4.
            if (asked >= midThreshold - 1e-9) {
              expect(plan.zScrew).toBeCloseTo(plan.rOut + asked / 2, 9);
            }
            prevScrew = plan.zScrew;
            prevEnd = plan.earOuterZ;
          }
        }
      }
    }
  });

  it("gives an M5 clamp without pockets and 20 mm ears room for a 10 mm washer all round on both faces", () => {
    const plan = pipeClampPlan({
      pipeClampParts: "twoHalves",
      pipeClampScrewSize: "M5",
      pipeClampSinkHead: false,
      pipeClampNutPocket: false,
      pipeClampEarLength: 20,
    });
    const washerRadius = 10 / 2;
    expect(plan.earLength).toBe(20);
    // Hole sits strictly in the middle of the 20 mm ear.
    expect(plan.zScrew - plan.rOut).toBeCloseTo(10, 9);
    expect(plan.earOuterZ - plan.zScrew).toBeCloseTo(10, 9);
    // Washer clears both the ring and the outer end along Z, and both top and bottom along Y.
    expect(plan.zScrew - plan.rOut).toBeGreaterThanOrEqual(washerRadius);
    expect(plan.earOuterZ - plan.zScrew).toBeGreaterThanOrEqual(washerRadius);
    expect(plan.yScrew).toBeGreaterThanOrEqual(washerRadius);
    expect(plan.height - plan.yScrew).toBeGreaterThanOrEqual(washerRadius);
    // Both faces are plain (no counterbore or nut pocket obstructing the washer).
    expect(plan.headDepth).toBe(0);
    expect(plan.nutDepth).toBe(0);
    expectClosedMeshWithBox({
      pipeClampParts: "twoHalves",
      pipeClampScrewSize: "M5",
      pipeClampSinkHead: false,
      pipeClampNutPocket: false,
      pipeClampEarLength: 20,
    }, "M5 plain 20mm ears");
  });
});

describe("pipeClampEarLength: modes, closed meshes and boxes", () => {
  it("ignores pipeClampEarLength on P-clip while keeping the stored value when switching parts", () => {
    const plain = pipeClampPlan({ pipeClampParts: "pClip" });
    const withEar = pipeClampPlan({ pipeClampParts: "pClip", pipeClampEarLength: 35 });
    expect(withEar).toEqual(plain);
    const mPlain = pipeClampMesh({ pipeClampParts: "pClip" }, SIDES).mesh;
    const mWithEar = pipeClampMesh({ pipeClampParts: "pClip", pipeClampEarLength: 35 }, SIDES).mesh;
    mPlain.orient();
    mWithEar.orient();
    expect(mWithEar.volume()).toBeCloseTo(mPlain.volume(), 6);

    // Canonicalizing a P-clip keeps the stored pipeClampEarLength so switching back restores it.
    const asPClip = canonicalizeShape({ ...newClamp({ pipeClampEarLength: 25 }), pipeClampParts: "pClip" });
    expect(asPClip.pipeClampEarLength).toBe(25);
    expect(asPClip.depth).toBeCloseTo(plain.depth, 6);
    const backToTwoHalves = canonicalizeShape({ ...asPClip, pipeClampParts: "twoHalves" });
    expect(backToTwoHalves.pipeClampEarLength).toBe(25);
    expect(pipeClampPlan(backToTwoHalves).earLength).toBe(25);
  });

  it("applies the same ear length to both rings of a double clamp", () => {
    for (const parts of ["onePiece", "twoHalves"] as const) {
      const baseFields: PipeClampFields = { pipeClampParts: parts, pipeClampDiameter: 25, pipeClampDiameter2: 18, pipeClampScrewSize: "M5", height: 15 };
      const auto = pipeClampPlan(baseFields);
      const long = expectClosedMeshWithBox({ ...baseFields, pipeClampEarLength: 25 }, `double ${parts}`);
      expect(long.earLength).toBe(25);
      expect(long.rings).toHaveLength(2);
      for (const ring of long.rings) {
        expect(ring.earOuterZ - ring.rOut).toBeCloseTo(25, 9);
        expect(ring.zScrew - ring.rOut).toBeCloseTo(12.5, 9);
      }
      expect(long.depth).toBeCloseTo(auto.depth + 2 * (25 - auto.minEarLength), 3);
    }
  });

  it("extends strap, single-ear strap, and stand-off plate with holes in line", () => {
    const autoStrap = pipeClampPlan({ pipeClampParts: "strap" });
    const longStrap = expectClosedMeshWithBox({ pipeClampParts: "strap", pipeClampEarLength: 24 }, "strap 24mm");
    expect(longStrap.depth).toBeCloseTo(autoStrap.depth + 2 * (24 - autoStrap.minEarLength), 3);

    const autoSingle = pipeClampPlan({ pipeClampParts: "strap", pipeClampSingleEar: true });
    const longSingle = expectClosedMeshWithBox({ pipeClampParts: "strap", pipeClampSingleEar: true, pipeClampEarLength: 24 }, "single-ear 24mm");
    expect(longSingle.depth).toBeCloseTo(autoSingle.depth + (24 - autoSingle.minEarLength), 3);

    for (const singleEar of [false, true]) {
      const fields: PipeClampFields = { pipeClampParts: "strap", pipeClampSingleEar: singleEar, pipeClampSpacer: true, pipeClampSpacerThickness: 5, pipeClampEarLength: 24 };
      const plan = expectClosedMeshWithBox(fields, `spacer singleEar=${singleEar}`);
      expect(plan.spacer).not.toBeNull();
      expect(plan.spacer!.zMax - plan.spacer!.zMin).toBeCloseTo(plan.depth, 3);
      expect(plan.spacer!.screwZs).toEqual(singleEar ? [plan.zScrew] : [-plan.zScrew, plan.zScrew]);
    }
  });

  it("builds a closed mesh with matching box for onePiece and twoHalves", () => {
    expectClosedMeshWithBox({ pipeClampParts: "onePiece", pipeClampEarLength: 22 }, "onePiece 22mm");
    expectClosedMeshWithBox({ pipeClampParts: "twoHalves", pipeClampEarLength: 22 }, "twoHalves 22mm");
  });
});

describe("pipeClampEarLength: normalisation, .lyl round trip, equality, defaults, scaling, tilt and handles", () => {
  it("normalises missing, non-finite, non-positive and over-max values", () => {
    expect(DEFAULT_PIPE_CLAMP_EAR_LENGTH).toBe(0);
    expect(MAX_PIPE_CLAMP_EAR_LENGTH).toBe(100);
    expect(normalizePipeClampEarLength(undefined)).toBe(0);
    expect(normalizePipeClampEarLength(null)).toBe(0);
    expect(normalizePipeClampEarLength("20")).toBe(0);
    expect(normalizePipeClampEarLength(Number.NaN)).toBe(0);
    expect(normalizePipeClampEarLength(Number.POSITIVE_INFINITY)).toBe(0);
    expect(normalizePipeClampEarLength(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(normalizePipeClampEarLength(-5)).toBe(0);
    expect(normalizePipeClampEarLength(0)).toBe(0);
    expect(normalizePipeClampEarLength(20.5)).toBe(20.5);
    expect(normalizePipeClampEarLength(100)).toBe(100);
    expect(normalizePipeClampEarLength(250)).toBe(100);
  });

  it("round-trips through .lyl (0 and positive) and refuses non-numbers or values below 0", async () => {
    for (const earLength of [0, 22.5]) {
      const shape = newClamp({ pipeClampParts: "twoHalves", pipeClampEarLength: earLength });
      const pack = await exportLylProject({
        projectId: `p-ear-${earLength}`,
        projectName: "Ear length test",
        createdAt: 1,
        modifiedAt: 2,
        shapes: [shape],
        history: [editorHistoryEntry([shape], [])],
        historyIndex: 0,
        assets: [],
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
      });
      const back = (await importLylProject(pack)).shapes[0];
      expect(back.pipeClampEarLength).toBe(earLength);
      expect(workplaneShapesEqual(shape, back)).toBe(true);
    }

    // Refused values in .lyl archive
    const valid = newClamp({ pipeClampEarLength: 0 });
    const pack = await exportLylProject({
      projectId: "p-ear-bad",
      projectName: "Bad ear length",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [valid],
      history: [editorHistoryEntry([valid], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const patchedArchive = (patch: Record<string, unknown>) => {
      const files = unzipSync(pack);
      const doc = JSON.parse(strFromU8(files["project.json"]));
      Object.assign(doc.states[0].nodes[0].definition, patch);
      files["project.json"] = strToU8(JSON.stringify(doc));
      return zipSync(files, { level: 0 });
    };

    await expect(importLylProject(patchedArchive({ pipeClampEarLength: -1 }))).rejects.toThrow(/pipeClampEarLength must not be below 0/);
    await expect(importLylProject(patchedArchive({ pipeClampEarLength: "20" }))).rejects.toThrow(/pipeClampEarLength must be a finite number/);
    await expect(importLylProject(patchedArchive({ pipeClampEarLength: null }))).rejects.toThrow(/pipeClampEarLength must be a finite number/);
    await expect(importLylProject(patchedArchive({ pipeClampEarLength: 0 }))).resolves.toBeTruthy();
  });

  it("treats missing pipeClampEarLength and 0 as equal (old design does not count as changed) and distinguishes different lengths", () => {
    const withZero = newClamp({ pipeClampEarLength: 0 });
    const oldShape = { ...withZero };
    delete oldShape.pipeClampEarLength;
    expect(workplaneShapesEqual(oldShape, withZero)).toBe(true);
    expect(workplaneShapesEqual(withZero, { ...withZero, pipeClampEarLength: 20 })).toBe(false);
    expect(workplaneShapesEqual({ ...withZero, pipeClampEarLength: 20 }, { ...withZero, pipeClampEarLength: 25 })).toBe(false);
  });

  it("saves defaults with a set length and with 0 (automatic)", () => {
    const asset = toolbarShapeAssets.find((item) => item.kind === "pipeClamp")!;

    // Saving a set length (20 mm) keeps it on newly created clamps.
    const withLen = newClamp({ pipeClampEarLength: 20 });
    const savedLen = shapeDefaultsFromShape(withLen);
    expect(savedLen?.pipeClampEarLength).toBe(20);
    const fromSavedLen = makeShapeFromAsset(asset, undefined, savedLen ?? undefined);
    expect(fromSavedLen.pipeClampEarLength).toBe(20);

    // Saving 0 (automatic) with another changed field does not carry over an old length; new clamp starts at 0.
    const autoLarge = newClamp({ pipeClampDiameter: 40, pipeClampEarLength: 0 });
    const savedAuto = shapeDefaultsFromShape(autoLarge, { pipeClamp: { pipeClampEarLength: 20 } });
    expect(savedAuto?.pipeClampEarLength).toBeUndefined();
    const fromSavedAuto = makeShapeFromAsset(asset, undefined, savedAuto ?? undefined);
    expect(fromSavedAuto.pipeClampEarLength).toBe(0);

    // Explicitly stored 0 in shape customizations normalises cleanly as 0.
    const normZero = normalizeShapeCustomizations({ pipeClamp: { pipeClampEarLength: 0 } });
    expect(normZero.pipeClamp?.pipeClampEarLength).toBe(0);
  });

  it("keeps a set ear length fixed when scaling by percent, and keeps automatic automatic", () => {
    const setClamp = newClamp({ pipeClampParts: "twoHalves", pipeClampEarLength: 24 });
    const scaledSet = scaleShapesByPercent([setClamp], 200, "each", () => 1000);
    expect(scaledSet.ok).toBe(true);
    if (scaledSet.ok) {
      expect(scaledSet.patches[0].patch.pipeClampEarLength).toBeUndefined();
      const after = canonicalizeShape({ ...setClamp, ...scaledSet.patches[0].patch });
      expect(after.pipeClampEarLength).toBe(24);
      expect(pipeClampPlan(after).earLength).toBe(24);
    }

    const autoClamp = newClamp({ pipeClampParts: "twoHalves", pipeClampEarLength: 0 });
    const scaledAuto = scaleShapesByPercent([autoClamp], 200, "each", () => 1000);
    expect(scaledAuto.ok).toBe(true);
    if (scaledAuto.ok) {
      expect(scaledAuto.patches[0].patch.pipeClampEarLength).toBeUndefined();
      const after = canonicalizeShape({ ...autoClamp, ...scaledAuto.patches[0].patch });
      expect(after.pipeClampEarLength).toBe(0);
      expect(pipeClampPlan(after).earLength).toBe(pipeClampPlan(after).minEarLength);
    }
  });

  it("keeps a lying clamp's lowest point when ear length changes its box", () => {
    const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape]).min.y;
    const sized = (base: WorkplaneShape, earLength: number) => {
      const plan = pipeClampPlan({ ...base, pipeClampEarLength: earLength });
      return { pipeClampEarLength: earLength, width: plan.width, depth: plan.depth, height: plan.height, size: Math.max(plan.width, plan.depth) };
    };
    for (const turned of [{ rotationX: 90 }, { rotationZ: 90 }, { rotationX: 90, rotation: 30 }, { rotationX: -90, rotationZ: 20 }]) {
      const base = newClamp({ pipeClampParts: "twoHalves", elevation: 30, ...turned });
      const after = canonicalizeShape({ ...base, ...heightPatchKeepingBase(base, sized(base, 30)) });
      expect(bottom(after), JSON.stringify(turned)).toBeCloseTo(bottom(base), 2);
    }
    for (const turned of [{}, { rotationX: 30 }, { rotationX: 180 }]) {
      const base = newClamp({ pipeClampParts: "twoHalves", ...turned });
      expect(heightPatchKeepingBase(base, sized(base, 30))).not.toHaveProperty("elevation");
    }
  });

  it("keeps the plan's box, ear length and place when dragged by a side handle or a corner handle", () => {
    const clamp = newClamp({ pipeClampParts: "twoHalves", pipeClampEarLength: 25, x: 10, z: -5, elevation: 0 });
    const plan = pipeClampPlan(clamp);
    const pull = (handleKey: string, by: THREE.Vector3, shiftKey: boolean) => {
      const frame = selectionFrameForShapes([clamp], [clamp.id])!;
      const signs = resizeSignsForHandle(handleKey);
      const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
      const transform = {
        startShape: clamp,
        items: [{ id: clamp.id, startShape: clamp, startCenter: shapeCenter(clamp), startQuaternion: new THREE.Quaternion() }],
        selectionFrame: frame,
        scaleStartPoint: start,
        scaleSigns: signs,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      } as unknown as TransformDragState;
      const patch = resizeShapeFromFrameHandle(transform, start.clone().add(by), handleKey, shiftKey, false, 0, 1000);
      return canonicalizeShape({ ...clamp, ...patch } as WorkplaneShape);
    };

    for (const handle of ["right", "left", "near", "far", "near-right", "far-left"]) {
      const signs = resizeSignsForHandle(handle);
      for (const shiftKey of [false, true]) {
        const pulled = pull(handle, new THREE.Vector3(signs.x * 15, 0, signs.z * 15), shiftKey);
        expect(shapeWidth(pulled), `${handle} shift=${shiftKey} width`).toBeCloseTo(plan.width, 6);
        expect(shapeDepth(pulled), `${handle} shift=${shiftKey} depth`).toBeCloseTo(plan.depth, 6);
        expect(pulled.height, `${handle} shift=${shiftKey} height`).toBeCloseTo(plan.height, 6);
        expect(pulled.pipeClampEarLength, `${handle} shift=${shiftKey} earLength`).toBe(25);
        expect(pulled.x, `${handle} shift=${shiftKey} x`).toBeCloseTo(clamp.x, 6);
        expect(pulled.z, `${handle} shift=${shiftKey} z`).toBeCloseTo(clamp.z, 6);
        expect(pulled.elevation ?? 0, `${handle} shift=${shiftKey} elevation`).toBeCloseTo(clamp.elevation ?? 0, 6);
      }
    }
  });

  it("is registered in MCP for pipeClamp only with schema limits 0..100", () => {
    expect(MCP_SHAPE_SETTING_KEYS).toContain("pipeClampEarLength");
    expect(settingKinds.pipeClampEarLength).toEqual(["pipeClamp"]);
    const entry = (shapeSettingSchema as Record<string, { type?: string; minimum?: number; maximum?: number; description?: string }>).pipeClampEarLength;
    expect(entry).toBeDefined();
    expect(entry.type).toBe("number");
    expect(entry.minimum).toBe(0);
    expect(entry.maximum).toBe(100);
    expect(entry.description).toMatch(/Pipe clamp only/i);

    expect(() => validatePipeClampMcpParams({})).not.toThrow();
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: null })).not.toThrow();
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: 0 })).not.toThrow();
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: 20 })).not.toThrow();
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: 100 })).not.toThrow();
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: "20" })).toThrow(/pipeClampEarLength must be a finite number/);
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: Number.NaN })).toThrow(/pipeClampEarLength must be a finite number/);
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: -1 })).toThrow(/pipeClampEarLength must be between 0 and 100/);
    expect(() => validatePipeClampMcpParams({ pipeClampEarLength: 101 })).toThrow(/pipeClampEarLength must be between 0 and 100/);
  });
});
