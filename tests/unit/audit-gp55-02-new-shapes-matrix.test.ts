import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, exportSolidVolume, groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { lithophaneStandBox } from "@/lib/lithophane/stand";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { mirroredShapePatch } from "@/lib/mirrorPivot";
import { wheelPresetFields } from "@/lib/modelWheel";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { withTaperAngles } from "@/lib/taperAngle";
import { loadTextFonts } from "@/lib/textFonts";
import { threadCounterpartShape } from "@/lib/threadCounterpart";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The shapes and settings that came with 2.0, crossed with the ordinary commands. No fixed numbers: what a command may
 * not change (the volume of a turned, mirrored, saved or grouped body) and what has to add up (what a cut takes away is
 * what both bodies share) hold for every one of them.
 */

type Runtime = Awaited<ReturnType<typeof getManifoldRuntime>>;
let runtime: Runtime;
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
  runtime = await getManifoldRuntime();
});

const fromLibrary = (kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const asset = libraryShapeAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, fields as never), ...fields, id: "body", elevation: 0 });
};
const tapered = (kind: "box" | "cylinder", width: number, depth: number, across: number, along: number) => {
  const plain = fromLibrary(kind, { width, depth, size: Math.max(width, depth), height: 25 });
  return canonicalizeShape({ ...plain, ...withTaperAngles(plain, { taperAngleWidth: across, taperAngleDepth: along }) });
};
const CASES: Record<string, () => WorkplaneShape> = {
  "tyre without tread": () => fromLibrary("tyre", wheelPresetFields("slick" as never, "tyre") as Partial<WorkplaneShape>),
  "rim": () => fromLibrary("rim"),
  "lattice tower, narrowing": () => fromLibrary("latticeTower"),
  "base of a lampshade": () => {
    const plain = fromLibrary("lithophaneStand", { lithophaneStand: { form: "round" } } as unknown as Partial<WorkplaneShape>);
    return canonicalizeShape({ ...plain, ...lithophaneStandBox(plain as never) } as WorkplaneShape);
  },
  "vase with a star section": () => fromLibrary("vase", { width: 60, depth: 60, size: 60, height: 60, vase: normalizeVaseSettings({ diameter: 60, height: 60, quality: "entwurf", vaseV2: true, body: "massiv", section: "stern", profile: "zylinder" } as never) } as Partial<WorkplaneShape>),
  "box tapered by angle": () => tapered("box", 30, 20, 10, -12),
  "cylinder tapered by angle": () => tapered("cylinder", 30, 30, 8, 8),
  "nut made for a screw": () => canonicalizeShape({ ...threadCounterpartShape(fromLibrary("thread")), id: "body" }),
  "U channel with dovetails": () => fromLibrary("bentTube", { bentTubeProfile: "uChannel", channelDovetail: "both" } as Partial<WorkplaneShape>),
  "gear with a keyway": () => fromLibrary("gear", { boreForm: "keyway", boreDiameter: 10 } as Partial<WorkplaneShape>),
};

// A solid vase is drawn without its lid of a top, as the slicer's vase mode prints it: its view is no closed body.
const DRAWN_OPEN = new Set(["vase with a star section"]);

const solidOf = (mesh: MeshData) => {
  const read = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(mesh.vertices.flat()), triVerts: Uint32Array.from(mesh.faces.flat()) });
  read.merge();
  return runtime.Manifold.ofMesh(read);
};
const volumeOf = (shape: WorkplaneShape) => solidOf(meshForShape(shape)).volume();

/** How many edges have no neighbour running the other way, points within 0.05 µm taken as one. */
function openEdges(mesh: MeshData) {
  const points = new Map<string, number>();
  const ids = mesh.vertices.map((vertex) => {
    const key = vertex.map((value) => Math.round(value * 2e4)).join();
    if (!points.has(key)) points.set(key, points.size);
    return points.get(key)!;
  });
  const edges = new Map<string, number>();
  for (const face of mesh.faces) {
    for (let corner = 0; corner < 3; corner += 1) {
      const [a, b] = [ids[face[corner]], ids[face[(corner + 1) % 3]]];
      if (a === b) continue;
      const key = a < b ? `${a} ${b}` : `${b} ${a}`;
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
    }
  }
  return [...edges.values()].filter(Boolean).length;
}

/** The volume of a shape as the view draws it. */
function drawnVolume(shape: WorkplaneShape) {
  const object = createShapeObject(shape, false, undefined, false, undefined, 0, true);
  object.updateMatrixWorld(true);
  let volume = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.userData.isEdgeLine || child.userData.isOutline || child.userData.isOverlay) return;
    const position = child.geometry.getAttribute("position");
    const index = child.geometry.getIndex();
    const turned = child.matrixWorld.determinant() < 0 ? -1 : 1;
    for (let corner = 0; corner + 2 < (index?.count ?? position.count); corner += 3) {
      [a, b, c].forEach((point, at) => point.fromBufferAttribute(position, index ? index.getX(corner + at) : corner + at).applyMatrix4(child.matrixWorld));
      volume += turned * a.dot(b.cross(c)) / 6;
    }
  });
  return volume;
}

/** `got` within `share` of `want`. */
const near = (got: number, want: number, share = 0.001) => expect(Math.abs(got - want) / want).toBeLessThan(share);

describe.each(Object.entries(CASES))("2.0: %s", (name, make) => {
  it("keeps its volume turned, mirrored, saved and drawn", async () => {
    const shape = make();
    const volume = volumeOf(shape);
    expect(volume).toBeGreaterThan(1);
    expect(openEdges(meshForShape(shape))).toBe(0);
    if (!DRAWN_OPEN.has(name)) near(drawnVolume(shape), volume, 0.002);
    near((await exportSolidVolume([shape])).volumeMm3, volume);

    const turned = canonicalizeShape({ ...shape, rotation: 35, rotationX: 20, rotationZ: -15, x: 12, elevation: 7 });
    near(volumeOf(turned), volume);
    for (const axis of ["x", "y", "z"] as const) near(volumeOf(canonicalizeShape({ ...turned, ...mirroredShapePatch(turned, axis, 4) })), volume);

    const saved = await exportLylProject({ projectName: "Saved", createdAt: 1, modifiedAt: 1, shapes: [turned], history: [], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: "1", placementElevation: 0 } as never);
    near(volumeOf((await importLylProject(saved as Uint8Array)).shapes[0]), volume, 1e-5);
  }, 60_000);

  it("loses to a cut what the two bodies share, and comes back whole", async () => {
    const shape = make();
    const volume = volumeOf(shape);
    const width = shapeWidth(shape);
    const slab = fromLibrary("box", { width: width * 0.6, depth: shapeDepth(shape) * 0.63, height: shape.height * 0.37, size: width * 0.6, x: width * 0.31, z: 0.13 });
    const tool = canonicalizeShape({ ...slab, id: "tool", elevation: shape.height * 0.21 });
    const shared = solidOf(meshForShape(shape)).intersect(solidOf(meshForShape(tool))).volume();

    const cut = (await buildGroupedShapeFromSelection([shape, { ...tool, hole: true }], 2e6)).group!;
    near((await exportSolidVolume([cut])).volumeMm3, volume - shared, 0.002);
    expect(openEdges(meshForShape(cut))).toBe(0);
    near(drawnVolume(cut), volume - shared, 0.003);
    const joined = (await buildGroupedShapeFromSelection([shape, tool], 2e6)).group!;
    near((await exportSolidVolume([joined])).volumeMm3, volume + volumeOf(tool) - shared, 0.002);
    const asHole = (await buildGroupedShapeFromSelection([tool, { ...shape, hole: true }], 2e6)).group!;
    near((await exportSolidVolume([asHole])).volumeMm3, volumeOf(tool) - shared, 0.002);

    near(volumeOf(ungroupedParts(cut).find((part) => !part.hole)!), volume);

    // In a bundle the body stays one of its own: twice as large it is drawn as it goes into a file.
    const bundle = canonicalizeShape({ ...groupedShape([shape, { ...tool, x: width * 2 }])!, groupOperation: "bundle" });
    near((await exportSolidVolume([bundle])).volumeMm3, volume + volumeOf(tool));
    const grown = canonicalizeShape({ ...bundle, width: shapeWidth(bundle) * 1.2, depth: shapeDepth(bundle) * 1.2, height: bundle.height * 1.2, size: bundle.size * 1.2 });
    if (!DRAWN_OPEN.has(name)) near(drawnVolume(grown), (await exportSolidVolume([grown])).volumeMm3, 0.003);
  }, 60_000);
});
