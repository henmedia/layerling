import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  createLoftGeometry,
  loftEffectiveLips,
  loftFieldsFromMeasures,
  loftFrameSize,
  loftMeasures,
  loftMeasuresPatch,
  loftProfileLoops,
  loftStoredMeasures,
  normalizeLoftMeasures,
  type LoftShapeFields,
} from "@/lib/loftGeometry";
import { loftShellCavity } from "@/lib/loftShellCavity";
import { validateCadProfile } from "@/lib/cadProfileSolid";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2666: straight collars ("lips") at the bottom and top ends of the Loft shape.
 */

function loftFields(fields: Partial<LoftShapeFields> = {}): LoftShapeFields {
  const base: LoftShapeFields = {
    size: 100,
    height: 60,
    loftBottomOutline: "rectangle",
    loftTopOutline: "round",
    loftBottomWidth: 100,
    loftBottomDepth: 60,
    loftTopWidth: 50,
    loftTopDepth: 50,
    loftBottomCorner: 0,
    loftTopCorner: 0,
    loftOffsetX: 0,
    loftOffsetZ: 0,
    loftWall: 0,
    ...fields,
  };
  const { width, depth } = loftFrameSize(loftStoredMeasures(base), base.height);
  return { width, depth, ...base, ...fields };
}

function loftShape(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = shapeDefaultsAsset("loft")!;
  const created = makeShapeFromAsset(asset);
  const fields = loftFields(patch);
  return { ...created, ...fields, id: "loft-1", ...patch };
}

/** Signed volume and count of non-manifold/open edges (0 = closed watertight mesh). */
function meshCheck(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const k = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join(",");
    if (!ids.has(k)) ids.set(k, ids.size);
    return ids.get(k) as number;
  };
  const edges = new Map<string, number>();
  let volume = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [position.getX(i + k), position.getY(i + k), position.getZ(i + k)]);
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    const v = [id(i), id(i + 1), id(i + 2)];
    for (let e = 0; e < 3; e += 1) {
      const [p, q] = [v[e], v[(e + 1) % 3]];
      if (p === q) continue;
      const edge = `${Math.min(p, q)}-${Math.max(p, q)}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 2).length };
}

/** Horizontal extent [minX, maxX, minZ, maxZ] of vertices at height y. */
function sliceExtent(geometry: THREE.BufferGeometry, y: number, tol = 1e-3) {
  const position = geometry.getAttribute("position");
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let count = 0;
  for (let i = 0; i < position.count; i += 1) {
    if (Math.abs(position.getY(i) - y) > tol) continue;
    const x = position.getX(i), z = position.getZ(i);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    count += 1;
  }
  return { count, width: maxX - minX, depth: maxZ - minZ, minX, maxX, minZ, maxZ };
}

/** Whether any triangle lies in the plane y = targetY and covers (px, pz). */
function capCoversPoint(geometry: THREE.BufferGeometry, targetY: number, px: number, pz: number) {
  const pos = geometry.getAttribute("position");
  const sign = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) =>
    (ax - cx) * (bz - cz) - (bx - cx) * (az - cz);
  for (let i = 0; i < pos.count; i += 3) {
    const ys = [pos.getY(i), pos.getY(i + 1), pos.getY(i + 2)];
    if (ys.some((y) => Math.abs(y - targetY) > 1e-3)) continue;
    const [ax, az] = [pos.getX(i), pos.getZ(i)];
    const [bx, bz] = [pos.getX(i + 1), pos.getZ(i + 1)];
    const [cx, cz] = [pos.getX(i + 2), pos.getZ(i + 2)];
    const d1 = sign(px, pz, ax, az, bx, bz);
    const d2 = sign(px, pz, bx, bz, cx, cz);
    const d3 = sign(px, pz, cx, cz, ax, az);
    const hasNeg = d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9;
    const hasPos = d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9;
    if (!(hasNeg && hasPos)) return true;
  }
  return false;
}

describe("Loft straight lips at both ends (Discussion #2666)", () => {
  it("produces identical geometry and CAD profile when lips are 0 or omitted", () => {
    const oldShape = loftFields();
    const zeroShape = loftFields({ loftBottomLip: 0, loftTopLip: 0 });
    const gOld = createLoftGeometry(oldShape);
    const gZero = createLoftGeometry(zeroShape);
    expect(Array.from(gZero.getAttribute("position").array)).toEqual(Array.from(gOld.getAttribute("position").array));
    expect(loftProfileLoops(zeroShape)).toEqual(loftProfileLoops(oldShape));
    expect(loftFieldsFromMeasures(normalizeLoftMeasures({})).loftBottomLip).toBeUndefined();
    expect(loftFieldsFromMeasures(normalizeLoftMeasures({})).loftTopLip).toBeUndefined();
    gOld.dispose();
    gZero.dispose();
  });

  it("builds straight bottom and top collars within total height and matches analytical volume", () => {
    // 100x60 rectangle to 50mm circle, height 60, lips 10 and 15
    const adapter = loftFields({ loftBottomLip: 10, loftTopLip: 15 });
    const geom = createLoftGeometry(adapter);
    const check = meshCheck(geom);
    expect(check.open).toBe(0);
    expect(geom.boundingBox!.min.y).toBeCloseTo(0, 4);
    expect(geom.boundingBox!.max.y).toBeCloseTo(60, 4);
    expect(geom.boundingBox!.max.x - geom.boundingBox!.min.x).toBeCloseTo(100, 3);
    expect(geom.boundingBox!.max.z - geom.boundingBox!.min.z).toBeCloseTo(60, 3);

    // Bottom collar at y=0 and y=10 is exactly 100x60
    const s0 = sliceExtent(geom, 0);
    const s10 = sliceExtent(geom, 10);
    expect(s0.width).toBeCloseTo(100, 3);
    expect(s0.depth).toBeCloseTo(60, 3);
    expect(s10.width).toBeCloseTo(100, 3);
    expect(s10.depth).toBeCloseTo(60, 3);

    // Top collar at y=45 and y=60 is exactly 50x50
    const s45 = sliceExtent(geom, 45);
    const s60 = sliceExtent(geom, 60);
    expect(s45.width).toBeCloseTo(50, 3);
    expect(s45.depth).toBeCloseTo(50, 3);
    expect(s60.width).toBeCloseTo(50, 3);
    expect(s60.depth).toBeCloseTo(50, 3);
    geom.dispose();

    // Analytical volume check on round-to-round: R1=20, R2=10, H=60, bottomLip=10, topLip=15, transH=35
    const cyl = loftFields({
      loftBottomOutline: "round", loftTopOutline: "round",
      loftBottomWidth: 40, loftBottomDepth: 40, loftTopWidth: 20, loftTopDepth: 20,
      height: 60, loftBottomLip: 10, loftTopLip: 15, loftSegments: 180,
    });
    const cylGeom = createLoftGeometry(cyl);
    const cylCheck = meshCheck(cylGeom);
    expect(cylCheck.open).toBe(0);
    const expectedVol = Math.PI * 20 * 20 * 10
      + (Math.PI * 35 / 3) * (20 * 20 + 20 * 10 + 10 * 10)
      + Math.PI * 10 * 10 * 15;
    expect(cylCheck.volume).toBeCloseTo(expectedVol, -2); // within ~0.5% due to 180-gon discretization
    expect(Math.abs(cylCheck.volume - expectedVol) / expectedVol).toBeLessThan(0.005);
    cylGeom.dispose();
  });

  it("keeps a hollow loft open at both ends with bottom and top walls running straight through lips", () => {
    const hollow = loftFields({ loftWall: 3, loftTopWall: 1.5, loftBottomLip: 10, loftTopLip: 15 });
    const solid = loftFields({ loftWall: 0, loftBottomLip: 10, loftTopLip: 15 });
    const gHollow = createLoftGeometry(hollow);
    const gSolid = createLoftGeometry(solid);
    const cHollow = meshCheck(gHollow);
    const cSolid = meshCheck(gSolid);
    expect(cHollow.open).toBe(0);
    expect(cHollow.volume).toBeGreaterThan(0);
    expect(cHollow.volume).toBeLessThan(cSolid.volume);
    // Open at both ends: center (0, 0) is NOT covered by cap triangles at y=0 or y=60
    expect(capCoversPoint(gHollow, 0, 0, 0)).toBe(false);
    expect(capCoversPoint(gHollow, 60, 0, 0)).toBe(false);
    // Solid IS covered at both ends
    expect(capCoversPoint(gSolid, 0, 0, 0)).toBe(true);
    expect(capCoversPoint(gSolid, 60, 0, 0)).toBe(true);
    gHollow.dispose();
    gSolid.dispose();
  });

  it("keeps the highest point at the set height when combined with tilt, and fits its frame", () => {
    const base = loftFields({ loftBottomLip: 10, loftTopLip: 15, height: 60 });
    const { patch } = loftMeasuresPatch(base, { tiltX: 20, tiltZ: 10 });
    const tilted: LoftShapeFields = { ...base, ...patch };
    const geom = createLoftGeometry(tilted);
    const check = meshCheck(geom);
    expect(check.open).toBe(0);
    expect(geom.boundingBox!.min.y).toBeCloseTo(0, 3);
    expect(geom.boundingBox!.max.y).toBeCloseTo(60, 2);
    expect(geom.boundingBox!.max.x - geom.boundingBox!.min.x).toBeCloseTo(tilted.width!, 1);
    expect(geom.boundingBox!.max.z - geom.boundingBox!.min.z).toBeCloseTo(tilted.depth!, 1);
    geom.dispose();
  });

  it("clamps lips when their sum is too large and keeps lip lengths when frame is dragged", () => {
    const clamped = loftEffectiveLips({ bottomLip: 40, topLip: 40 }, 60);
    expect(clamped.bottomLip + clamped.topLip).toBeCloseTo(59, 6);
    expect(clamped.bottomLip).toBeCloseTo(29.5, 6);
    expect(clamped.topLip).toBeCloseTo(29.5, 6);

    const base = loftFields({ height: 60, loftBottomLip: 10, loftTopLip: 15 });
    // Single-lip edit exceeding room clamps against height - otherLip - minTransition
    const { patch: singlePatch } = loftMeasuresPatch(base, { bottomLip: 55 });
    expect(singlePatch.loftBottomLip).toBeCloseTo(44, 6);
    expect(singlePatch.loftTopLip).toBeCloseTo(15, 6);

    // Dragging the frame bigger stretches ends but keeps bottomLip and topLip unchanged
    const stretched = loftMeasures({ ...base, width: 200, depth: 120 });
    expect(stretched.bottomWidth).toBeCloseTo(200, 4);
    expect(stretched.bottomLip).toBe(10);
    expect(stretched.topLip).toBe(15);
  });

  it("works with smooth transitions, extra middle sections, and valid CAD profiles", () => {
    const smooth = loftFields({ loftSmooth: 1, loftBottomLip: 10, loftTopLip: 15, loftWall: 2 });
    const gSmooth = createLoftGeometry(smooth);
    expect(meshCheck(gSmooth).open).toBe(0);
    expect(gSmooth.boundingBox!.max.y).toBeCloseTo(60, 4);
    gSmooth.dispose();

    const pSmooth = loftProfileLoops(smooth);
    expect(pSmooth.bottomLip).toBe(10);
    expect(pSmooth.topLip).toBe(15);
    expect(pSmooth.height).toBeCloseTo(35, 6);
    expect(() => validateCadProfile({ kind: "loft", ...pSmooth, height: pSmooth.height ?? 60 })).not.toThrow();

    const withMiddles = loftFields({
      loftBottomLip: 10, loftTopLip: 15, height: 60,
      loftSections: [{ at: 0.5, outline: "round", width: 70, depth: 70, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 }],
      loftThrough: "straight",
    });
    const gMid = createLoftGeometry(withMiddles);
    expect(meshCheck(gMid).open).toBe(0);
    // Middle section at at=0.5 sits at y = 10 + 0.5 * 35 = 27.5 with diameter 70
    const sMid = sliceExtent(gMid, 27.5);
    expect(sMid.width).toBeCloseTo(70, 3);
    gMid.dispose();

    const pMid = loftProfileLoops(withMiddles);
    expect(pMid.bottomLip).toBe(10);
    expect(pMid.topLip).toBe(15);
    expect(() => validateCadProfile({ kind: "loft", ...pMid, height: pMid.height ?? 60 })).not.toThrow();

    // loftShellCavity preserves lips
    const cavity = loftShellCavity(loftShape({ loftBottomLip: 10, loftTopLip: 15, loftWall: 0 }), 2);
    expect(cavity).not.toBeNull();
    expect(cavity!.bottomLip).toBe(10);
    expect(cavity!.topLip).toBe(15);
  });

  it("round-trips through .lyl project save/open, undo equality, shape defaults, and MCP settings", async () => {
    const shape = loftShape({ loftBottomLip: 10, loftTopLip: 15, loftWall: 2 });
    const bytes = await exportLylProject({
      projectId: "p-lips", projectName: "Loft Lips", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const loaded = await importLylProject(bytes);
    expect(loaded.shapes[0].loftBottomLip).toBe(10);
    expect(loaded.shapes[0].loftTopLip).toBe(15);

    // Undo equality sees lip changes
    expect(workplaneShapesEqual(shape, { ...shape, loftBottomLip: 12 })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, loftTopLip: 12 })).toBe(false);

    // Shape defaults & workspace settings
    const defaults = shapeDefaultsFromShape(shape);
    expect(defaults?.loftBottomLip).toBe(10);
    expect(defaults?.loftTopLip).toBe(15);
    const norm = normalizeShapeCustomizations({ loft: { loftBottomLip: 10, loftTopLip: 15 } });
    expect(norm.loft?.loftBottomLip).toBe(10);
    expect(norm.loft?.loftTopLip).toBe(15);

    // MCP settings & summary
    expect(MCP_SHAPE_SETTING_KEYS).toContain("loftBottomLip");
    expect(MCP_SHAPE_SETTING_KEYS).toContain("loftTopLip");
    const summary = mcpShapeSummary(shape);
    expect(summary.settings?.loftBottomLip).toBe(10);
    expect(summary.settings?.loftTopLip).toBe(15);
  });
});
