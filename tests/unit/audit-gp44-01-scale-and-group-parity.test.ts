import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { groupOpensAsDrawn, groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, hasFixedSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { MeshData, ShapeKind, WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const COMPANION: WorkplaneShape = canonicalizeShape({
  id: "companion",
  name: "Companion",
  kind: "box",
  color: "#cccccc",
  x: 500,
  z: 0,
  elevation: 0,
  width: 10,
  depth: 10,
  height: 10,
  size: 10,
  rotation: 0,
});

function meshStats(mesh: MeshData, sx = 1, sy = 1, sz = 1) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let vol6 = 0;
  for (const [x0, y0, z0] of mesh.vertices) {
    const x = x0 * sx, y = y0 * sy, z = z0 * sz;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  for (const [i, j, k] of mesh.faces) {
    const a = mesh.vertices[i], b = mesh.vertices[j], c = mesh.vertices[k];
    if (!a || !b || !c) continue;
    const ax = a[0] * sx, ay = a[1] * sy, az = a[2] * sz;
    const bx = b[0] * sx, by = b[1] * sy, bz = b[2] * sz;
    const cx = c[0] * sx, cy = c[1] * sy, cz = c[2] * sz;
    vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return { dx: maxX - minX, dy: maxY - minY, dz: maxZ - minZ, vol: Math.abs(vol6) / 6 };
}

function collectAllShapeCases(): Array<{ label: string; kind: ShapeKind; shape: WorkplaneShape }> {
  const allAssets = [...toolbarShapeAssets, ...libraryShapeAssets];
  const seenKind = new Set<ShapeKind>();
  const entries: Array<{ label: string; kind: ShapeKind; shape: WorkplaneShape }> = [];
  for (const asset of allAssets) {
    if (asset.kind === "sketch" || asset.kind === "scribble" || asset.kind === "mesh") continue;
    if (seenKind.has(asset.kind)) continue;
    seenKind.add(asset.kind);
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, 0, 0), id: `k-${asset.kind}`, x: 0, z: 0, elevation: 0 });
    entries.push({ label: asset.kind, kind: asset.kind, shape });
  }
  const pcAsset = allAssets.find((a) => a.kind === "pipeClamp")!;
  entries.push({
    label: "pipeClamp (slots+spacer)",
    kind: "pipeClamp",
    shape: canonicalizeShape({
      ...makeShapeFromAsset(pcAsset, 0, 0),
      id: "k-pc-slots",
      x: 0,
      z: 0,
      elevation: 0,
      pipeClampParts: "strap",
      pipeClampSpacer: true,
      pipeClampSpacerThickness: 4,
      pipeClampSlots: true,
      pipeClampSlotWidth: 2,
      pipeClampSlotPitch: 6,
      pipeClampSlotDepth: 3,
    }),
  });
  entries.push({
    label: "pipeClamp (twoPipes)",
    kind: "pipeClamp",
    shape: canonicalizeShape({
      ...makeShapeFromAsset(pcAsset, 0, 0),
      id: "k-pc-2",
      x: 0,
      z: 0,
      elevation: 0,
      pipeClampParts: "both",
      pipeClampDiameter: 20,
      pipeClampDiameter2: 16,
    }),
  });
  const boxAsset = allAssets.find((a) => a.kind === "box")!;
  entries.push({
    label: "box (boxFrame)",
    kind: "box",
    shape: canonicalizeShape({
      ...makeShapeFromAsset(boxAsset, 0, 0),
      id: "k-box-frame",
      x: 0,
      z: 0,
      elevation: 0,
      width: 40,
      depth: 30,
      height: 20,
      boxFrame: true,
      boxFrameX: 4,
      boxFrameY: 4,
      boxFrameZ: 4,
    }),
  });
  entries.push({
    label: "box (taper+slope)",
    kind: "box",
    shape: canonicalizeShape({
      ...makeShapeFromAsset(boxAsset, 0, 0),
      id: "k-box-ts",
      x: 0,
      z: 0,
      elevation: 0,
      width: 40,
      depth: 30,
      height: 20,
      taperTopWidth: 24,
      taperTopDepth: 18,
      slopeSide: "right",
      slopeEnd: 10,
    }),
  });
  return entries;
}

const ALL_CASES = collectAllShapeCases();

// Intentional design differences between group-ungroup and Scale by percent:
// - brick: resized groups keep stretched bricks for 1.209.0 compatibility (audit-gp25-08).
// - latch: in a resized group, a latch stretches with the group's box so ungrouping restores the exact drawn body as in 1.218.0.
const INTENTIONAL_PARITY_EXCEPTIONS = new Set(["brick", "latch"]);

// Kinds whose kept mm features (fillets, wall thicknesses, clearances, screw countersinks, slots, pattern spacing,
// discrete teeth) already differed in volume when opened from a stretched group in 1.218.0 ("the same body with its
// roundings kept", editorBooleans.ts:6316). Listed here so no other kind can silently gain a volume divergence.
const LEGACY_KEPT_FEATURE_VOLUME_DIFF = new Set([
  "roundedBox",
  "slot",
  "cove",
  "tube",
  "counterbore",
  "countersink",
  "doubleCountersink",
  "teardrop",
  "port",
  "keyhole",
  "screwBoss",
  "finishingWasher",
  "turningKnob",
  "shelfConnector",
  "spring",
  "skadis",
  "gear",
  "hirth",
  "pulley",
  "knurl",
  "hinge",
  "dovetail",
  "snapFit",
  "crescent",
  "patties",
  "windowFrame",
  "box (boxFrame)",
  // Only in height: its screw holes stay round.
  "pipeClamp",
  "pipeClamp (slots+spacer)",
  "pipeClamp (twoPipes)",
]);

// Discrete/fixed-feature shapes that intentionally quantize or shift box center when scaled 200% -> 50%:
// - gridfinity: discrete 7 mm height unit + fixed 4.4 mm stacking lip (3u -> 7u -> 4u).
// - pulley, brick, pipeClamp: discrete teeth/studs or fixed screw ears shift `together` center slightly on 200%->50%.
const DISCRETE_HEIGHT_ROUNDTRIP = new Set(["gridfinity"]);
const DISCRETE_TOGETHER_SHIFT = new Set(["gridfinity", "pulley", "brick", "pipeClamp", "pipeClamp (slots+spacer)", "pipeClamp (twoPipes)"]);

describe("Audit gp44-01: restoreGroupedChildren vs scaleShapesByPercent parity across every shape kind", () => {
  it("covers all parametric catalog kinds", () => {
    expect(ALL_CASES.length).toBeGreaterThanOrEqual(70);
  });

  it("matches uniform 1.5x restoreGroupedChildren against scaleShapesByPercent(150%) for every shape kind", () => {
    const mismatches: string[] = [];
    for (const { label, shape } of ALL_CASES) {
      if (hasFixedSize(shape) || INTENTIONAL_PARITY_EXCEPTIONS.has(label)) continue;
      const g = groupedShape([shape, COMPANION])!;
      const stretched = canonicalizeShape({
        ...g,
        width: shapeWidth(g) * 1.5,
        height: g.height * 1.5,
        depth: shapeDepth(g) * 1.5,
        size: Math.max(shapeWidth(g) * 1.5, shapeDepth(g) * 1.5),
      });
      const restored = restoreGroupedChildren(stretched)[0];
      const pctRes = scaleShapesByPercent([shape], 150, "each", () => 10_000);
      expect(pctRes.ok, `${label} scaleShapesByPercent(150%)`).toBe(true);
      if (!pctRes.ok) continue;
      const scaled = canonicalizeShape({ ...shape, ...pctRes.patches[0].patch });

      const diffs: string[] = [];
      for (const dim of ["width", "depth", "height"] as const) {
        const a = dim === "width" ? shapeWidth(restored) : dim === "depth" ? shapeDepth(restored) : restored.height;
        const b = dim === "width" ? shapeWidth(scaled) : dim === "depth" ? shapeDepth(scaled) : scaled.height;
        if (Math.abs(a - b) > 1e-3) diffs.push(`${dim}:${a.toFixed(4)} vs ${b.toFixed(4)}`);
      }
      const keys = new Set([...Object.keys(restored), ...Object.keys(scaled)]);
      for (const key of keys) {
        if (["id", "name", "x", "z", "elevation", "size", "width", "depth", "height"].includes(key)) continue;
        const a = (restored as Record<string, unknown>)[key];
        const b = (scaled as Record<string, unknown>)[key];
        if (typeof a === "number" && typeof b === "number") {
          if (Math.abs(a - b) > 1e-3) diffs.push(`${key}:${a.toFixed(4)} vs ${b.toFixed(4)}`);
        } else if (typeof a === "number" || typeof b === "number") {
          // Ignore canonicalizeShape filling default number when the other omitted it only if the mesh agrees.
          if (key.startsWith("pipeClamp") || key.startsWith("ladder") || key.startsWith("latch")) {
            diffs.push(`${key}:${String(a)} vs ${String(b)}`);
          }
        }
      }
      if (diffs.length) mismatches.push(`${label}: ${diffs.join(", ")}`);
    }
    expect(mismatches).toEqual([]);
  });

  it("keeps groupOpensAsDrawn aligned with actual mesh bbox and volume across 4 stretches", () => {
    const falsePositives: string[] = [];
    const stretches = [
      ["1.5/1.2/0.8", 1.5, 1.2, 0.8],
      ["1.5/1.5/1.5", 1.5, 1.5, 1.5],
      ["1/1.5/1", 1, 1.5, 1],
      ["0.6/0.6/0.6", 0.6, 0.6, 0.6],
    ] as const;
    for (const [tag, sx, sy, sz] of stretches) {
      for (const { label, shape } of ALL_CASES) {
        if (hasFixedSize(shape)) continue;
        const g = groupedShape([shape, COMPANION])!;
        const stretched = canonicalizeShape({
          ...g,
          width: shapeWidth(g) * sx,
          height: g.height * sy,
          depth: shapeDepth(g) * sz,
          size: Math.max(shapeWidth(g) * sx, shapeDepth(g) * sz),
        });
        if (!groupOpensAsDrawn(stretched)) continue;
        const restored = restoreGroupedChildren(stretched)[0];
        const drawn = meshStats(meshForShape(shape), sx, sy, sz);
        const got = meshStats(meshForShape(restored), 1, 1, 1);
        const maxDimDiff = Math.max(Math.abs(got.dx - drawn.dx), Math.abs(got.dy - drawn.dy), Math.abs(got.dz - drawn.dz));
        const volPct = drawn.vol > 1e-6 ? (Math.abs(got.vol - drawn.vol) / drawn.vol) * 100 : 0;
        if (maxDimDiff > 0.5) {
          // skadis hook depth floor (9.40 mm vs 7.44 mm at 0.6x) and evenly stretched screwBoss (routed to exact
          // atOwnSize via groupOpening="other", see stretchedGroupCutEdges.e2e.ts) already behaved this way in 1.218.0.
          if (label === "skadis" && tag === "0.6/0.6/0.6") continue;
          if (label === "screwBoss" && tag === "1.5/1.5/1.5") continue;
          falsePositives.push(`[${tag}] ${label}: dimDiff=${maxDimDiff.toFixed(3)} mm (drawn ${drawn.dx.toFixed(2)}x${drawn.dy.toFixed(2)}x${drawn.dz.toFixed(2)} vs got ${got.dx.toFixed(2)}x${got.dy.toFixed(2)}x${got.dz.toFixed(2)})`);
        } else if (volPct > 1.0 && !LEGACY_KEPT_FEATURE_VOLUME_DIFF.has(label)) {
          falsePositives.push(`[${tag}] ${label}: volDiff=${volPct.toFixed(2)}% (drawn V=${drawn.vol.toFixed(1)} vs got V=${got.vol.toFixed(1)})`);
        }
      }
    }
    expect(falsePositives).toEqual([]);
  }, 30_000);

  it("keeps latch restored exactly as drawn across stretches and keeps through-hole screwBoss open on height-only stretch", () => {
    const latch = ALL_CASES.find((c) => c.label === "latch")!.shape;
    const latchBase = groupedShape([latch, COMPANION])!;
    for (const [sx, sy, sz] of [[1.5, 1.2, 0.8], [1.5, 1.5, 1.5], [1, 1.5, 1], [0.6, 0.6, 0.6]] as const) {
      const stretched = canonicalizeShape({
        ...latchBase,
        width: shapeWidth(latchBase) * sx,
        height: latchBase.height * sy,
        depth: shapeDepth(latchBase) * sz,
        size: Math.max(shapeWidth(latchBase) * sx, shapeDepth(latchBase) * sz),
      });
      expect(groupOpensAsDrawn(stretched)).toBe(true);
      const restored = restoreGroupedChildren(stretched)[0];
      const drawn = meshStats(meshForShape(latch), sx, sy, sz);
      const got = meshStats(meshForShape(restored), 1, 1, 1);
      expect(Math.abs(got.dx - drawn.dx)).toBeLessThan(1e-3);
      expect(Math.abs(got.dy - drawn.dy)).toBeLessThan(1e-3);
      expect(Math.abs(got.dz - drawn.dz)).toBeLessThan(1e-3);
      expect(Math.abs(got.vol - drawn.vol) / drawn.vol).toBeLessThan(1e-3);
    }

    // screwBoss stays open on uniform and height-only stretches (exact atOwnSize path in stretchedGroupCutEdges.e2e.ts)
    // and stays closed when stretched unevenly across X and Z (circular post cannot stretch oval).
    const bossDefault = ALL_CASES.find((c) => c.label === "screwBoss")!.shape;
    const bossGroup = groupedShape([bossDefault, COMPANION])!;
    const bossTall = canonicalizeShape({ ...bossGroup, height: bossGroup.height * 1.5 });
    expect(groupOpensAsDrawn(bossTall)).toBe(true);
    const bossUniform = canonicalizeShape({
      ...bossGroup,
      width: shapeWidth(bossGroup) * 1.5,
      height: bossGroup.height * 1.5,
      depth: shapeDepth(bossGroup) * 1.5,
      size: shapeWidth(bossGroup) * 1.5,
    });
    expect(groupOpensAsDrawn(bossUniform)).toBe(true);
    const bossUneven = canonicalizeShape({
      ...bossGroup,
      width: shapeWidth(bossGroup) * 1.5,
      height: bossGroup.height * 1.2,
      depth: shapeDepth(bossGroup) * 0.8,
      size: shapeWidth(bossGroup) * 1.5,
    });
    expect(groupOpensAsDrawn(bossUneven)).toBe(false);
  });

  it("scales cagedLadder uniformly in a group with matching volume and keeps non-uniform cagedLadder closed", () => {
    const ladder = ALL_CASES.find((c) => c.label === "cagedLadder")!.shape;
    const base = groupedShape([ladder, COMPANION])!;

    const uniform = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 1.5,
      height: base.height * 1.5,
      depth: shapeDepth(base) * 1.5,
      size: Math.max(shapeWidth(base) * 1.5, shapeDepth(base) * 1.5),
    });
    expect(groupOpensAsDrawn(uniform)).toBe(true);
    const restoredUniform = restoreGroupedChildren(uniform)[0];
    const drawnU = meshStats(meshForShape(ladder), 1.5, 1.5, 1.5);
    const gotU = meshStats(meshForShape(restoredUniform), 1, 1, 1);
    expect(Math.abs(gotU.vol - drawnU.vol) / drawnU.vol).toBeLessThan(0.005);

    const nonUniform = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 1.5,
      height: base.height * 1.2,
      depth: shapeDepth(base) * 0.8,
      size: Math.max(shapeWidth(base) * 1.5, shapeDepth(base) * 0.8),
    });
    expect(groupOpensAsDrawn(nonUniform)).toBe(false);

    // Sideways alone the rungs stay where they are: it opens as drawn, as in 1.218.0, and its edges keep their numbers.
    const sideways = canonicalizeShape({ ...base, width: shapeWidth(base) * 1.3, size: Math.max(shapeWidth(base) * 1.3, shapeDepth(base)) });
    expect(groupOpensAsDrawn(sideways)).toBe(true);
  });

  it("scales pipeClamp mm settings on group ungroup while leaving unresized groups and baked meshes unchanged", () => {
    const clamp = ALL_CASES.find((c) => c.label === "pipeClamp (slots+spacer)")!.shape;
    const base = groupedShape([clamp, COMPANION])!;
    // Unresized saved group opens and restores identically.
    expect(groupOpensAsDrawn(base)).toBe(true);
    const unresized = restoreGroupedChildren(base)[0];
    expect(unresized.pipeClampDiameter).toBe(clamp.pipeClampDiameter);
    expect(unresized.pipeClampWall).toBe(clamp.pipeClampWall);

    // Uniformly stretched 1.5x group stays closed for STEP (fixed ears/play) and ungroups with scaled diameter/wall/slots/spacer.
    const stretched = canonicalizeShape({
      ...base,
      width: shapeWidth(base) * 1.5,
      height: base.height * 1.5,
      depth: shapeDepth(base) * 1.5,
      size: Math.max(shapeWidth(base) * 1.5, shapeDepth(base) * 1.5),
    });
    expect(groupOpensAsDrawn(stretched)).toBe(false);
    const restored = restoreGroupedChildren(stretched)[0];
    expect(restored.pipeClampDiameter).toBeCloseTo(clamp.pipeClampDiameter! * 1.5, 4);
    expect(restored.pipeClampWall).toBeCloseTo(clamp.pipeClampWall! * 1.5, 4);
    expect(restored.pipeClampSpacerThickness).toBeCloseTo(clamp.pipeClampSpacerThickness! * 1.5, 4);
    expect(restored.pipeClampSlotWidth).toBeCloseTo(clamp.pipeClampSlotWidth! * 1.5, 4);
    expect(restored.pipeClampSlotPitch).toBeCloseTo(clamp.pipeClampSlotPitch! * 1.5, 4);
    expect(restored.pipeClampSlotDepth).toBeCloseTo(clamp.pipeClampSlotDepth! * 1.5, 4);

    // Stretched in height alone it opens as in 1.218.0: edges treated on such a group keep their numbers.
    const tallOnly = canonicalizeShape({ ...base, height: base.height * 1.5 });
    expect(groupOpensAsDrawn(tallOnly)).toBe(true);

    // Baked (importedMesh) pipeClamp in a stretched group scales its box without overwriting settings.
    const baked = canonicalizeShape({
      ...clamp,
      id: "baked-pc",
      importedMesh: { positions: [-1, 0, -1, 1, 0, -1, 0, 1, 1], baseWidth: 2, baseDepth: 2, baseHeight: 1, triangleCount: 1, sourceFormat: "json" },
    });
    const bakedGroup = groupedShape([baked, COMPANION])!;
    const bakedStretched = canonicalizeShape({
      ...bakedGroup,
      width: shapeWidth(bakedGroup) * 1.5,
      height: bakedGroup.height * 1.5,
      depth: shapeDepth(bakedGroup) * 1.5,
      size: Math.max(shapeWidth(bakedGroup) * 1.5, shapeDepth(bakedGroup) * 1.5),
    });
    const bakedRestored = restoreGroupedChildren(bakedStretched)[0];
    expect(bakedRestored.pipeClampDiameter).toBe(clamp.pipeClampDiameter);
    expect(shapeWidth(bakedRestored)).toBeCloseTo(shapeWidth(baked) * 1.5, 3);
  });

  it.each(["each", "together"] as const)("round-trips scaleShapesByPercent 200 to 50 percent (%s) within 1e-4 mm across all continuous shape kinds", (mode) => {
    const failures: string[] = [];
    for (const { label, shape } of ALL_CASES) {
      if (hasFixedSize(shape)) continue;
      if (DISCRETE_HEIGHT_ROUNDTRIP.has(label)) continue;
      if (mode === "together" && DISCRETE_TOGETHER_SHIFT.has(label)) continue;

      const input = mode === "each" ? [shape] : [shape, COMPANION];
      const up = scaleShapesByPercent(input, 200, mode, () => 10_000);
      expect(up.ok, `[${mode}] ${label} 200%`).toBe(true);
      if (!up.ok) continue;
      const upShapes = input.map((s) => {
        const p = up.patches.find((e) => e.id === s.id);
        return p ? canonicalizeShape({ ...s, ...p.patch }) : s;
      });
      const down = scaleShapesByPercent(upShapes, 50, mode, () => 10_000);
      expect(down.ok, `[${mode}] ${label} 50%`).toBe(true);
      if (!down.ok) continue;
      const back = canonicalizeShape({ ...upShapes[0], ...down.patches.find((e) => e.id === shape.id)!.patch });

      const diffs: string[] = [];
      for (const dim of ["width", "depth", "height", "x", "z", "elevation"] as const) {
        const a = dim === "width" ? shapeWidth(shape) : dim === "depth" ? shapeDepth(shape) : (shape[dim] ?? 0);
        const b = dim === "width" ? shapeWidth(back) : dim === "depth" ? shapeDepth(back) : (back[dim] ?? 0);
        if (Math.abs(a - b) > 1e-4) diffs.push(`${dim}:${a}->${b}`);
      }
      for (const key of Object.keys(shape)) {
        if (["width", "depth", "height", "size", "x", "z", "elevation", "id", "name"].includes(key)) continue;
        const a = (shape as Record<string, unknown>)[key];
        const b = (back as Record<string, unknown>)[key];
        if (typeof a === "number" && typeof b === "number" && Math.abs(a - b) > 1e-4) {
          diffs.push(`${key}:${a}->${b}`);
        }
      }
      if (diffs.length) failures.push(`[${mode}] ${label}: ${diffs.join(", ")}`);
    }
    expect(failures).toEqual([]);
  });
});
