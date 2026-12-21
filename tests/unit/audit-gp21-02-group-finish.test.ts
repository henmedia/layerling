import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildGroupedShapeFromSelection,
  buildHullShapeFromSelection,
  buildIntersectionShapeFromSelection,
  colorSeparatedExportMeshes,
  groupedShape,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { groupShowsPartColors } from "@/lib/groupColors";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const TRIANGLE_LIMIT = 200_000;

function makeBox(id: string, x: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    elevation: 0,
    ...extra,
  };
}

function makeCylinder(id: string, x: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "cylinder",
    color: "#3b82f6",
    x,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    elevation: 0,
    sides: 24,
    ...extra,
  };
}

function makeImportedBox(id: string, x: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = makeBox(id, 0);
  const mesh = meshForShape(base);
  const positions: number[] = [];
  for (const [a, b, c] of mesh.faces) {
    for (const idx of [a, b, c]) {
      positions.push(mesh.vertices[idx][0], mesh.vertices[idx][1], mesh.vertices[idx][2]);
    }
  }
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#3b82f6",
    x,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    elevation: 0,
    importedMesh: {
      positions,
      baseWidth: 20,
      baseDepth: 20,
      baseHeight: 20,
      triangleCount: mesh.faces.length,
      sourceFormat: "stl",
    },
    ...extra,
  };
}

describe("audit gp21-02: display finish propagation on hole cuts and single-colour groups", () => {
  it("keeps finish on a manifold hole cut (cylinder solid + hole) and drops it on mixed finishes", async () => {
    const solid = makeCylinder("cyl", 0, { finish: "wood" });
    const hole = makeCylinder("hole", 0, { hole: true, width: 8, depth: 8, size: 8, height: 24, elevation: -2, finish: "glossy" });
    const res = await buildGroupedShapeFromSelection([solid, hole], TRIANGLE_LIMIT);
    expect(res.group).not.toBeNull();
    expect(res.group!.id).toMatch(/^grouped-manifold-cut/);
    expect(res.group!.finish).toBe("wood");

    const plain = makeCylinder("cyl2", 0);
    const plainRes = await buildGroupedShapeFromSelection([plain, hole], TRIANGLE_LIMIT);
    expect(plainRes.group).not.toBeNull();
    expect(plainRes.group!.finish).toBeUndefined();
    // Geometry and triangles are identical (finish is display-only)
    expect(res.group!.importedMesh?.positions).toEqual(plainRes.group!.importedMesh?.positions);
    expect(res.group!.importedMesh?.triangleCount).toBe(plainRes.group!.importedMesh?.triangleCount);

    const mixedA = makeCylinder("a", -5, { finish: "wood" });
    const mixedB = makeCylinder("b", 5, { finish: "metal" });
    const mixedRes = await buildGroupedShapeFromSelection([mixedA, mixedB, hole], TRIANGLE_LIMIT);
    expect(mixedRes.group).not.toBeNull();
    expect(mixedRes.group!.finish).toBeUndefined();
  });

  it("keeps finish on the box-by-box fast-path hole cut and leaves mixed finishes unset", async () => {
    const solid = makeBox("box", 0, { finish: "metal" });
    const hole = makeBox("hole", 0, { hole: true, width: 8, depth: 8, size: 8, height: 24, elevation: -2 });
    const res = await buildGroupedShapeFromSelection([solid, hole], TRIANGLE_LIMIT);
    expect(res.group).not.toBeNull();
    expect(res.group!.id).toMatch(/^grouped-boolean/);
    expect(res.group!.finish).toBe("metal");

    const plainRes = await buildGroupedShapeFromSelection([makeBox("box2", 0), hole], TRIANGLE_LIMIT);
    expect(plainRes.group).not.toBeNull();
    expect(res.group!.importedMesh?.positions).toEqual(plainRes.group!.importedMesh?.positions);

    const mixedRes = await buildGroupedShapeFromSelection(
      [makeBox("b1", -6, { finish: "metal" }), makeBox("b2", 6, { finish: "stone" }), hole],
      TRIANGLE_LIMIT,
    );
    expect(mixedRes.group).not.toBeNull();
    expect(mixedRes.group!.finish).toBeUndefined();
  });

  it("keeps group-level finish when cutting a single-colour plain group and does not leak hidden child finish", async () => {
    const hole = makeCylinder("hole", 0, { hole: true, width: 6, depth: 6, size: 6, height: 24, elevation: -2 });

    const brushedGroup: WorkplaneShape = {
      ...groupedShape([makeBox("l", -6), makeBox("r", 6)])!,
      multicolor: false,
      finish: "brushed",
    };
    const cutBrushed = await buildGroupedShapeFromSelection([brushedGroup, hole], TRIANGLE_LIMIT);
    expect(cutBrushed.group).not.toBeNull();
    expect(cutBrushed.group!.finish).toBe("brushed");

    const plainGroupWithWoodChildren: WorkplaneShape = {
      ...groupedShape([makeBox("l", -6, { finish: "wood" }), makeBox("r", 6, { finish: "wood" })])!,
      multicolor: false,
      finish: undefined,
    };
    const cutPlain = await buildGroupedShapeFromSelection([plainGroupWithWoodChildren, hole], TRIANGLE_LIMIT);
    expect(cutPlain.group).not.toBeNull();
    expect(cutPlain.group!.finish).toBeUndefined();

    // Multicolor group with group-level finish opened by withMulticolorGroupsOpened still keeps its finish on cut
    const multiWithGroupFinish: WorkplaneShape = {
      ...groupedShape([makeBox("ml", -6, { color: "#ff0000" }), makeBox("mr", 6, { color: "#00ff00" })])!,
      multicolor: true,
      finish: "wood",
    };
    const cutMulti = await buildGroupedShapeFromSelection([multiWithGroupFinish, hole], TRIANGLE_LIMIT);
    expect(cutMulti.group).not.toBeNull();
    expect(cutMulti.group!.finish).toBe("wood");
  });

  it("keeps shared finish on imported mesh unions (manifold and fallback mergedMeshShape) and clears mixed finishes", async () => {
    const a = makeImportedBox("imp-a", -5, { finish: "stone" });
    const b = makeImportedBox("imp-b", 5, { finish: "stone" });
    const unionRes = await buildGroupedShapeFromSelection([a, b], TRIANGLE_LIMIT);
    expect(unionRes.group).not.toBeNull();
    expect(unionRes.group!.id).toMatch(/^grouped-manifold-union/);
    expect(unionRes.group!.finish).toBe("stone");

    const plainUnion = await buildGroupedShapeFromSelection([makeImportedBox("p-a", -5), makeImportedBox("p-b", 5)], TRIANGLE_LIMIT);
    expect(plainUnion.group).not.toBeNull();
    expect(unionRes.group!.importedMesh?.positions).toEqual(plainUnion.group!.importedMesh?.positions);

    const mixedUnion = await buildGroupedShapeFromSelection(
      [makeImportedBox("m-a", -5, { finish: "stone" }), makeImportedBox("m-b", 5, { finish: "wood" })],
      TRIANGLE_LIMIT,
    );
    expect(mixedUnion.group).not.toBeNull();
    expect(mixedUnion.group!.finish).toBeUndefined();

    // Fallback mergedMeshShape when triangleLimit is below mesh triangle count
    const fallbackSame = await buildGroupedShapeFromSelection([a, b], 1);
    expect(fallbackSame.group).not.toBeNull();
    expect(fallbackSame.group!.id).toMatch(/^grouped-mesh/);
    expect(fallbackSame.group!.finish).toBe("stone");

    const fallbackMixed = await buildGroupedShapeFromSelection(
      [makeImportedBox("fm-a", -5, { finish: "stone" }), makeImportedBox("fm-b", 5)],
      1,
    );
    expect(fallbackMixed.group).not.toBeNull();
    expect(fallbackMixed.group!.finish).toBeUndefined();
  });

  it("keeps shared finish on a bundle cut and leaves mixed bundle finishes unset", async () => {
    const bundleSame: WorkplaneShape = {
      ...groupedShape([
        makeBox("plate", 0, { finish: "wood" }),
        makeCylinder("bore", 0, { hole: true, width: 6, depth: 6, size: 6, height: 24, elevation: -2 }),
      ])!,
      groupOperation: "bundle",
    };
    const partner = makeBox("partner", 12, { finish: "wood" });
    const res = await buildGroupedShapeFromSelection([bundleSame, partner], TRIANGLE_LIMIT);
    expect(res.group).not.toBeNull();
    expect(res.group!.id).toMatch(/^grouped-bundle-cut/);
    expect(res.group!.finish).toBe("wood");

    const plainBundle: WorkplaneShape = {
      ...groupedShape([
        makeBox("plate-p", 0),
        makeCylinder("bore-p", 0, { hole: true, width: 6, depth: 6, size: 6, height: 24, elevation: -2 }),
      ])!,
      groupOperation: "bundle",
    };
    const plainRes = await buildGroupedShapeFromSelection([plainBundle, makeBox("partner-p", 12)], TRIANGLE_LIMIT);
    expect(plainRes.group).not.toBeNull();
    expect(res.group!.importedMesh?.positions).toEqual(plainRes.group!.importedMesh?.positions);

    const mixedRes = await buildGroupedShapeFromSelection([bundleSame, makeBox("partner-m", 12, { finish: "metal" })], TRIANGLE_LIMIT);
    expect(mixedRes.group).not.toBeNull();
    expect(mixedRes.group!.finish).toBeUndefined();
  });

  it("keeps shared finish on intersection and leaves mixed finishes unset", async () => {
    const a = makeBox("ia", -4, { finish: "glossy" });
    const b = makeBox("ib", 4, { finish: "glossy" });
    const same = await buildIntersectionShapeFromSelection([a, b], TRIANGLE_LIMIT);
    expect(same.group).not.toBeNull();
    expect(same.group!.id).toMatch(/^grouped-manifold-intersection/);
    expect(same.group!.finish).toBe("glossy");

    const plain = await buildIntersectionShapeFromSelection([makeBox("pa", -4), makeBox("pb", 4)], TRIANGLE_LIMIT);
    expect(plain.group).not.toBeNull();
    expect(same.group!.importedMesh?.positions).toEqual(plain.group!.importedMesh?.positions);

    const withHole = await buildIntersectionShapeFromSelection(
      [makeBox("s", 0, { finish: "matte" }), makeBox("h", 4, { hole: true })],
      TRIANGLE_LIMIT,
    );
    expect(withHole.group).not.toBeNull();
    expect(withHole.group!.finish).toBe("matte");

    const mixed = await buildIntersectionShapeFromSelection(
      [makeBox("ma", -4, { finish: "glossy" }), makeBox("mb", 4, { finish: "matte" })],
      TRIANGLE_LIMIT,
    );
    expect(mixed.group).not.toBeNull();
    expect(mixed.group!.finish).toBeUndefined();
  });

  it("keeps shared finish on hull, leaves mixed and holes-only hulls unset", async () => {
    const a = makeBox("ha", -12, { finish: "brushed" });
    const b = makeBox("hb", 12, { finish: "brushed" });
    const same = await buildHullShapeFromSelection([a, b], TRIANGLE_LIMIT);
    expect(same.group).not.toBeNull();
    expect(same.group!.id).toMatch(/^grouped-hull/);
    expect(same.group!.finish).toBe("brushed");

    const plain = await buildHullShapeFromSelection([makeBox("hpa", -12), makeBox("hpb", 12)], TRIANGLE_LIMIT);
    expect(plain.group).not.toBeNull();
    expect(same.group!.importedMesh?.positions).toEqual(plain.group!.importedMesh?.positions);

    const mixed = await buildHullShapeFromSelection([makeBox("hma", -12, { finish: "brushed" }), makeBox("hmb", 12)], TRIANGLE_LIMIT);
    expect(mixed.group).not.toBeNull();
    expect(mixed.group!.finish).toBeUndefined();

    const holesOnly = await buildHullShapeFromSelection(
      [makeCylinder("hh1", -10, { hole: true, finish: "wood" }), makeCylinder("hh2", 10, { hole: true, finish: "wood" })],
      TRIANGLE_LIMIT,
    );
    expect(holesOnly.group).not.toBeNull();
    expect(holesOnly.group!.hole).toBe(true);
    expect(holesOnly.group!.finish).toBeUndefined();
  });

  it("keeps shared finish on display-merged plain groups, leaves mixed finishes unset, and keeps groupedShape unchanged", async () => {
    const same = await buildGroupedShapeFromSelection(
      [makeBox("pa", -12, { finish: "wood" }), makeBox("pb", 12, { finish: "wood" })],
      TRIANGLE_LIMIT,
    );
    expect(same.group).not.toBeNull();
    expect(same.group!.multicolor).toBe(false);
    expect(same.group!.finish).toBe("wood");

    const plain = await buildGroupedShapeFromSelection([makeBox("qa", -12), makeBox("qb", 12)], TRIANGLE_LIMIT);
    expect(plain.group).not.toBeNull();
    expect(meshForShape(same.group!)).toEqual(meshForShape(plain.group!));

    const mixed = await buildGroupedShapeFromSelection(
      [makeBox("ma", -12, { finish: "wood" }), makeBox("mb", 12, { finish: "metal" })],
      TRIANGLE_LIMIT,
    );
    expect(mixed.group).not.toBeNull();
    expect(mixed.group!.multicolor).toBe(false);
    expect(mixed.group!.finish).toBeUndefined();

    const oneUnset = await buildGroupedShapeFromSelection(
      [makeBox("ua", -12, { finish: "wood" }), makeBox("ub", 12)],
      TRIANGLE_LIMIT,
    );
    expect(oneUnset.group).not.toBeNull();
    expect(oneUnset.group!.multicolor).toBe(false);
    expect(oneUnset.group!.finish).toBeUndefined();

    // Direct groupedShape stays untouched (used by bundles & audit-gp19-28)
    const direct = groupedShape([makeBox("da", -12, { finish: "wood" }), makeBox("db", 12, { finish: "wood" })]);
    expect(direct).not.toBeNull();
    expect(direct!.finish).toBeUndefined();
  });

  it("leaves export meshes identical with or without finish and opens 1.208.0 saved groups unchanged", async () => {
    const cutFinished = (await buildGroupedShapeFromSelection(
      [makeCylinder("c1", 0, { finish: "metal" }), makeCylinder("h1", 0, { hole: true, width: 8, depth: 8, size: 8, height: 24, elevation: -2 })],
      TRIANGLE_LIMIT,
    )).group!;
    const cutPlain = (await buildGroupedShapeFromSelection(
      [makeCylinder("c2", 0), makeCylinder("h2", 0, { hole: true, width: 8, depth: 8, size: 8, height: 24, elevation: -2 })],
      TRIANGLE_LIMIT,
    )).group!;

    const visFinished = visibleExportShapes([cutFinished]).visible;
    const visPlain = visibleExportShapes([cutPlain]).visible;
    const expFinished = await colorSeparatedExportMeshes(visFinished, visFinished.map(meshForShape));
    const expPlain = await colorSeparatedExportMeshes(visPlain, visPlain.map(meshForShape));
    expect(expFinished.meshes.length).toBeGreaterThan(0);
    expect(expFinished.meshes.length).toBe(expPlain.meshes.length);
    for (let i = 0; i < expFinished.meshes.length; i++) {
      expect(expFinished.meshes[i].vertices).toEqual(expPlain.meshes[i].vertices);
      expect(expFinished.meshes[i].faces).toEqual(expPlain.meshes[i].faces);
    }

    // 1.208.0 saved group without finish opens unchanged
    const saved1208: WorkplaneShape = {
      ...cutPlain,
      id: "saved-1208-group",
      finish: undefined,
    };
    const loaded = canonicalizeShape(saved1208);
    expect(loaded.finish).toBeUndefined();
    expect(loaded.width).toBe(saved1208.width);
    expect(loaded.depth).toBe(saved1208.depth);
    expect(loaded.height).toBe(saved1208.height);
    expect(groupShowsPartColors(loaded)).toBe(false);
  });
});
