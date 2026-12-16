import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { flareOffsetAt, MAX_SHAPE_FLARE, MIN_SHAPE_FLARE, normalizeShapeFlare, shapeFlare, shapeFlareReachAt, shapeTakesFlare } from "@/lib/shapeFlare";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { cadModifierProfileForShape, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { stepSourceForShape, worldAabb } from "@/lib/stepExport";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { bedOverhangs, shapeBedFootprint } from "@/lib/printBed";
import { createFlaredShapeGeometry, flaredHalfExtents } from "@/lib/flaredShapeGeometry";
import { surfaceTextureMaskOf } from "@/lib/surfaceTextureShape";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A flare at a shape's foot or top (a comment on PR #2486): a fillet or chamfer that runs outward from the walls into
 * the face the shape stands on. It is a setting of the shape, so it stays when a group is opened again; the mesh, the
 * exact body and the cut must all build the same flare.
 */

let manifold: Awaited<ReturnType<typeof manifoldModule>>;
let cad: OcctKernel;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
  const { OcctKernel } = await import("occt-wasm");
  const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") } as Parameters<typeof OcctKernel.init>[0]);
}, 120_000);

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `test-${kind}`, name: kind, kind, color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 14, height: 10, rotation: 0, ...extra } as WorkplaneShape;
}

const meshVolume = (source: WorkplaneShape) => {
  const mesh = meshForShape(source);
  return closedMeshVolume(mesh.vertices, mesh.faces);
};

const exactVolume = (source: WorkplaneShape) => {
  const part = cadModifierProfileForShape(source);
  expect(part).toBeTruthy();
  return cad.getVolume(profileExtrusionSolid(cad, part!));
};

/** What a fillet of radius r adds round a cylinder of radius R, by Pappus: the hollow's section times its path. */
function filletRingVolume(radius: number, fillet: number) {
  const area = fillet * fillet * (1 - Math.PI / 4);
  const centroid = (fillet * (10 - 3 * Math.PI)) / (12 - 3 * Math.PI);
  return 2 * Math.PI * (radius + centroid) * area;
}

/** What a 45-degree chamfer of size c adds round a w by d box, its corners mitred: a frustum less the box's prism. */
const chamferFrustumVolume = (width: number, depth: number, chamfer: number) => (width + depth) * chamfer * chamfer + (4 * chamfer ** 3) / 3;

describe("the flare's size and the shapes that take it", () => {
  it("keeps the size between 0.1 and 50 mm, and none, 0 or no number is none", () => {
    expect(normalizeShapeFlare(undefined)).toBeUndefined();
    expect(normalizeShapeFlare(0)).toBeUndefined();
    expect(normalizeShapeFlare(-2)).toBeUndefined();
    expect(normalizeShapeFlare(Number.NaN)).toBeUndefined();
    expect(normalizeShapeFlare("3")).toBeUndefined();
    expect(normalizeShapeFlare(0.01)).toBe(MIN_SHAPE_FLARE);
    expect(normalizeShapeFlare(2.5)).toBe(2.5);
    expect(normalizeShapeFlare(900)).toBe(MAX_SHAPE_FLARE);
  });

  it("is taken by shapes with straight walls between a flat foot and top, and by nothing else", () => {
    for (const kind of ["box", "cylinder", "ellipse", "polygon", "roundedBox", "slot"] as const) {
      expect(shapeTakesFlare(shape(kind, { topBottomFillet: 0 }))).toBe(true);
    }
    for (const kind of ["sphere", "cone", "pyramid", "torus", "tube", "star", "text"] as const) expect(shapeTakesFlare(shape(kind))).toBe(false);
    expect(shapeTakesFlare(shape("box", { radius: 2 }))).toBe(false);
    expect(shapeTakesFlare(shape("box", { hole: true, cornerRelief: 1 }))).toBe(false);
    expect(shapeTakesFlare(shape("box", { boxFrame: true }))).toBe(false);
    expect(shapeTakesFlare(shape("cylinder", { cylinderAngle: 180 }))).toBe(false);
    expect(shapeTakesFlare(shape("cylinder", { hole: true, drillPointAngle: 118 }))).toBe(false);
    expect(shapeTakesFlare(shape("polygon", { polygonRoof: true }))).toBe(false);
    // A rounded box takes a flare only with a flat top and bottom.
    expect(shapeTakesFlare(shape("roundedBox", { topBottomFillet: 2 }))).toBe(false);
    expect(shapeTakesFlare(shape("roundedBox", { topBottomFillet: 0, bottomFillet: 1 }))).toBe(false);
    expect(shapeTakesFlare(shape("box", { taperTopScale: 0.5 }))).toBe(false);
  });

  it("is held below the height, the foot's first, so some wall always stays", () => {
    expect(shapeFlare(shape("box"))).toBeNull();
    expect(shapeFlare(shape("sphere", { flareBottom: 2 }))).toBeNull();
    expect(shapeFlare(shape("box", { flareBottom: 2 }))).toEqual({ bottom: 2, top: 0, chamfer: false });
    expect(shapeFlare(shape("box", { flareTop: 2, flareChamfer: true }))).toEqual({ bottom: 0, top: 2, chamfer: true });
    const tall = shapeFlare(shape("box", { height: 4, flareBottom: 10, flareTop: 10 }))!;
    expect(tall.bottom).toBeCloseTo(3.96, 9);
    expect(tall.top).toBe(0);
    const shared = shapeFlare(shape("box", { height: 4, flareBottom: 3, flareTop: 3 }))!;
    expect(shared.bottom).toBe(3);
    expect(shared.top).toBeCloseTo(0.96, 9);
  });

  it("reaches out by its size at the face and runs into the wall a size further along", () => {
    expect(flareOffsetAt(3, 0, false)).toBeCloseTo(3, 9);
    expect(flareOffsetAt(3, 3, false)).toBeCloseTo(0, 9);
    // Halfway up a fillet the hollow is still well out: 3 - sqrt(9 - 2.25).
    expect(flareOffsetAt(3, 1.5, false)).toBeCloseTo(3 - Math.sqrt(6.75), 9);
    expect(flareOffsetAt(3, 1.5, true)).toBeCloseTo(1.5, 9);
    const flared = shape("box", { flareBottom: 2, flareTop: 1 });
    expect(shapeFlareReachAt(flared, 0)).toBeCloseTo(2, 9);
    expect(shapeFlareReachAt(flared, 5)).toBe(0);
    expect(shapeFlareReachAt(flared, 10)).toBeCloseTo(1, 9);
    expect(shapeFlareReachAt(shape("box"), 0)).toBe(0);
  });
});

describe("the flared mesh", () => {
  it("leaves a shape without a flare as it was, vertex for vertex", () => {
    for (const kind of ["box", "cylinder", "slot"] as const) {
      expect(meshForShape(shape(kind, { flareBottom: 0 }))).toEqual(meshForShape(shape(kind)));
    }
    // A shape that cannot take one keeps the setting and builds without it.
    expect(meshForShape(shape("box", { radius: 2, flareBottom: 3 }))).toEqual(meshForShape(shape("box", { radius: 2 })));
  });

  it("is closed, and reaches out by the flare at the foot while the top keeps the body's size", () => {
    const flared = shape("box", { flareBottom: 3 });
    const mesh = meshForShape(flared);
    const positions = mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index]));
    const soup = analyzeTriangleSoup(positions);
    expect(soup.boundaryEdges).toBe(0);
    expect(soup.nonManifoldEdges).toBe(0);
    const foot = mesh.vertices.filter((vertex) => Math.abs(vertex[1]) < 1e-9);
    const top = mesh.vertices.filter((vertex) => Math.abs(vertex[1] - 10) < 1e-9);
    expect(Math.max(...foot.map((vertex) => vertex[0]))).toBeCloseTo(13, 6);
    expect(Math.max(...foot.map((vertex) => vertex[2]))).toBeCloseTo(10, 6);
    expect(Math.max(...top.map((vertex) => vertex[0]))).toBeCloseTo(10, 6);
  });

  it("adds what a fillet adds round a cylinder, and what a chamfer adds round a box", () => {
    const cylinder = shape("cylinder", { width: 10, depth: 10, size: 10, sides: 256, flareBottom: 3 });
    // The hollow is drawn in eight straight steps, which leave a little more than the round: well under a percent.
    const ring = meshVolume(cylinder) - Math.PI * 25 * 10;
    expect(ring / filletRingVolume(5, 3)).toBeGreaterThan(1);
    expect(ring / filletRingVolume(5, 3)).toBeLessThan(1.03);
    const box = shape("box", { flareBottom: 2, flareTop: 2, flareChamfer: true });
    expect(meshVolume(box)).toBeCloseTo(20 * 14 * 10 + 2 * chamferFrustumVolume(20, 14, 2), 6);
  });

  it("is a new geometry for the view when the flare changes, and a change of the design", () => {
    const plain = shape("cylinder");
    const signature = shapeGeometrySignature(shape("cylinder", { flareBottom: 2 }));
    expect(signature).not.toBe(shapeGeometrySignature(plain));
    expect(signature).not.toBe(shapeGeometrySignature(shape("cylinder", { flareBottom: 3 })));
    expect(signature).not.toBe(shapeGeometrySignature(shape("cylinder", { flareBottom: 2, flareChamfer: true })));
    expect(workplaneShapesEqual(plain, shape("cylinder", { flareTop: 1 }))).toBe(false);
    expect(workplaneShapesEqual(shape("cylinder", { flareBottom: 2 }), shape("cylinder", { flareBottom: 2, flareChamfer: true }))).toBe(false);
    expect(workplaneShapesEqual(shape("cylinder", { flareBottom: 2 }), shape("cylinder", { flareBottom: 2 }))).toBe(true);
  });
});

describe("the flared exact body", () => {
  it("is no analytic primitive but the outline pushed up, with the flare", () => {
    expect(cadModifierPrimitiveForAnalyticShape(shape("cylinder", { flareBottom: 2 }))).toBeNull();
    const round = { width: 10, depth: 10, size: 10 };
    expect(stepSourceForShape(shape("cylinder", round))).toBe("primitive");
    expect(stepSourceForShape(shape("cylinder", { ...round, flareBottom: 2 }))).toBe("profile");
    expect(cadModifierProfileForShape(shape("cylinder", { flareBottom: 2, flareChamfer: true }))).toMatchObject({ kind: "extrusion", height: 10, flare: { bottom: 2, top: 0, chamfer: true } });
  });

  it("has the volume a fillet and a chamfer give, as the mesh has it", () => {
    const cylinder = shape("cylinder", { width: 10, depth: 10, size: 10, flareBottom: 3 });
    expect(exactVolume(cylinder)).toBeCloseTo(Math.PI * 25 * 10 + filletRingVolume(5, 3), 1);
    const box = shape("box", { flareBottom: 2, flareTop: 2, flareChamfer: true });
    expect(exactVolume(box)).toBeCloseTo(20 * 14 * 10 + 2 * chamferFrustumVolume(20, 14, 2), 1);
    for (const source of [shape("slot", { flareBottom: 2, flareTop: 1 }), shape("polygon", { sides: 6, cornerFillet: 2, flareBottom: 2 }), shape("roundedBox", { cornerFillet: 3, topBottomFillet: 0, flareBottom: 2 })]) {
      expect(Math.abs(exactVolume(source) - meshVolume(source)) / exactVolume(source)).toBeLessThan(0.005);
    }
  }, 120_000);

  it("reaches out by the flare when STEP asks which bodies it touches", () => {
    const box = worldAabb(shape("box", { flareBottom: 3 }));
    expect(box.max[0] - box.min[0]).toBeCloseTo(26, 6);
    expect(box.max[1] - box.min[1]).toBeCloseTo(10, 6);
  });
});

describe("a flared post grouped with a plate", () => {
  it("goes to the kernel as its mesh, flare and all, and stays a setting of the post inside the group", async () => {
    const created: Parameters<typeof shapeToManifoldSolid>[2] = [];
    const post = shape("cylinder", { id: "post", width: 10, depth: 10, size: 10, sides: 256, elevation: 4, flareBottom: 3 });
    const solid = shapeToManifoldSolid(manifold, post, created);
    expect(solid?.volume()).toBeCloseTo(meshVolume(post), 3);
    expect(solid?.boundingBox().min[0]).toBeCloseTo(-8, 3);
    created.forEach((entry) => entry.delete());
    const plate = shape("box", { id: "plate", width: 40, depth: 40, size: 40, height: 4 });
    const result = await buildGroupedShapeFromSelection([plate, post], 200_000);
    // The group keeps its parts as they were set: opened again, the post still has its flare.
    expect(result.group?.groupedShapes?.find((part) => part.kind === "cylinder")?.flareBottom).toBe(3);
  });

  it("set as a hole flush with the plate's top, rounds the rim of the hole", async () => {
    const plate = shape("box", { id: "plate", width: 40, depth: 40, size: 40, height: 10 });
    const plain = shape("cylinder", { id: "bore", width: 10, depth: 10, size: 10, sides: 256, height: 10, hole: true });
    const rounded = { ...plain, flareTop: 2 };
    const volume = async (cutter: WorkplaneShape) => {
      const result = await buildGroupedShapeFromSelection([plate, cutter], 200_000);
      return analyzeTriangleSoup(Array.from(result.group!.importedMesh!.positions)).volume;
    };
    // Drawn in straight steps, the hollow takes a little more than the round would.
    const taken = (await volume(plain)) - (await volume(rounded));
    expect(taken / filletRingVolume(5, 2)).toBeGreaterThan(1);
    expect(taken / filletRingVolume(5, 2)).toBeLessThan(1.04);
  });
});

describe("the flare in the catalogue, the saved defaults and a saved design", () => {
  const asset = (kind: WorkplaneShape["kind"]) => toolbarShapeAssets.find((entry) => entry.kind === kind)!;

  it("starts without one, and takes one from the saved defaults", () => {
    expect(makeShapeFromAsset(asset("cylinder")).flareBottom).toBeUndefined();
    const made = makeShapeFromAsset(asset("cylinder"), undefined, { flareBottom: 2, flareTop: 1, flareChamfer: true });
    expect([made.flareBottom, made.flareTop, made.flareChamfer]).toEqual([2, 1, true]);
    expect(makeShapeFromAsset(asset("cylinder"), undefined, { flareBottom: 0, flareChamfer: true }).flareChamfer).toBeUndefined();
    expect(makeShapeFromAsset(asset("sphere"), undefined, { flareBottom: 2 }).flareBottom).toBeUndefined();
    const normalized = normalizeShapeCustomizations({ box: { flareBottom: 200, flareChamfer: true }, cylinder: { flareTop: 0 }, sphere: { flareBottom: 2 } });
    expect(normalized.box?.flareBottom).toBe(MAX_SHAPE_FLARE);
    expect(normalized.box?.flareChamfer).toBe(true);
    expect(normalized.cylinder?.flareTop).toBe(0);
    expect(normalized.sphere?.flareBottom).toBeUndefined();
    const saved = shapeDefaultsFromShape({ ...makeShapeFromAsset(asset("box")), flareBottom: 2 });
    expect(saved?.flareBottom).toBe(2);
    expect(sceneShape({ name: "Post", kind: "cylinder", color: "#888888", flareBottom: 1.5 }).flareBottom).toBe(1.5);
  });

  it("keeps it through a saved design, and refuses one that is no number", async () => {
    const flared = { ...shape("cylinder", { width: 10, depth: 10, size: 10, flareBottom: 2, flareTop: 1, flareChamfer: true }), id: "flared" };
    const plain = { ...shape("cylinder"), id: "plain" };
    const project = (list: WorkplaneShape[]) => exportLylProject({
      projectId: "flare", projectName: "Flare", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: list, history: [editorHistoryEntry(list, [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = new Map((await importLylProject(await project([flared, plain]))).shapes.map((entry) => [entry.id, entry]));
    expect(restored.get("flared")).toMatchObject({ flareBottom: 2, flareTop: 1, flareChamfer: true });
    expect(restored.get("plain")).not.toHaveProperty("flareBottom");
    expect(meshForShape(restored.get("flared")!)).toEqual(meshForShape(flared));
    await expect(importLylProject(await project([{ ...flared, flareBottom: "wide" }] as unknown as WorkplaneShape[]))).rejects.toThrow(/flareBottom/);
    await expect(importLylProject(await project([{ ...flared, flareChamfer: "yes" }] as unknown as WorkplaneShape[]))).rejects.toThrow(/flareChamfer/);
  });
});

describe("what reads a flared shape's reach (review of PR #2758)", () => {
  const triangle = { sides: 3, width: 20, depth: 20, size: 20, flareBottom: 5 };

  it("warns about a flare that hangs over the bed", () => {
    const box = shape("box", { x: 100, width: 20, depth: 20, flareBottom: 10 });
    expect(shapeBedFootprint(box).maxX).toBeCloseTo(120, 0);
    expect(bedOverhangs([box], 220, 220)).toHaveLength(1);
  });

  it("holds the mitred tips in the extents and in the STEP box", () => {
    const polygon = shape("polygon", triangle);
    const mesh = meshForShape(polygon);
    const reachX = Math.max(...mesh.vertices.map((vertex) => Math.abs(vertex[0])));
    const reachZ = Math.max(...mesh.vertices.map((vertex) => Math.abs(vertex[2])));
    const extents = flaredHalfExtents(polygon)!;
    expect(extents.x).toBeGreaterThanOrEqual(reachX - 1e-6);
    expect(extents.z).toBeGreaterThanOrEqual(reachZ - 1e-6);
    expect(worldAabb(polygon).max[2]).toBeGreaterThanOrEqual(reachZ - 1e-6);
  });

  it("is no convex texture mask", () => {
    const mask = surfaceTextureMaskOf(shape("box", { flareBottom: 4, flareChamfer: true }), "inside");
    expect(mask?.planes?.length ?? 0).toBe(0);
  });

  it("draws a triangle's rounded corners as round as the exact body", () => {
    const polygon = shape("polygon", { sides: 3, width: 20, depth: 20, size: 20, cornerFillet: 2, flareBottom: 3 });
    expect(meshVolume(polygon) / exactVolume(polygon)).toBeCloseTo(1, 2);
  });

  it("builds the exact body at a sharp tip", () => {
    for (const extra of [{ width: 10, depth: 20, flareBottom: 3 }, { width: 5, depth: 40, flareBottom: 3, flareChamfer: true }]) {
      expect(exactVolume(shape("polygon", { sides: 3, height: 10, ...extra }))).toBeGreaterThan(0);
    }
  });

  it("leaves no slab on a needle-thin triangle", () => {
    const part = cadModifierProfileForShape(shape("polygon", { sides: 3, width: 1.8, depth: 40, height: 10, flareBottom: 3 }));
    const box = cad.getBoundingBox(profileExtrusionSolid(cad, part!));
    expect(box.ymin).toBeGreaterThan(-1e-3);
    expect(box.ymax).toBeLessThan(10 + 1e-3);
  });

  it("shades a flared cylinder's wall smoothly", () => {
    const geometry = createFlaredShapeGeometry(shape("cylinder", { width: 20, depth: 20, sides: 64, flareBottom: 4 }))!;
    const normal = geometry.getAttribute("normal");
    const position = geometry.getAttribute("position");
    // One corner of the wall at the top has one normal, shared by the faces on both sides of it.
    const seen = new Set<string>();
    for (let index = 0; index < position.count; index += 1) {
      if (Math.abs(position.getY(index) - 10) < 1e-6 && Math.abs(position.getX(index) - 10) < 1e-6 && Math.abs(position.getZ(index)) < 1e-6 && Math.abs(normal.getY(index)) < 0.5) {
        seen.add(`${normal.getX(index).toFixed(4)},${normal.getZ(index).toFixed(4)}`);
      }
    }
    expect(seen.size).toBe(1);
  });
});
