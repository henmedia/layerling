import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearUnplacedMeshCache, meshForShape, type MeshData } from "@/lib/editorMeshCore";
import {
  buildGroupedShapeFromSelection,
  exportBodiesWithLooseHoles,
  paddedCutterShape,
  targetsToManifoldSolid,
} from "@/lib/editorBooleans";
import { bearingFootprint } from "@/lib/bearingGeometry";
import { gridfinitySize } from "@/lib/gridfinityGeometry";
import { pulleyFootprint } from "@/lib/pulleyGeometry";

/*
 * Audit gp24-14: parametric shapes whose geometry ignores or snaps `width`/`depth`/`height`
 * (bearing, pulley, Gridfinity, fixed-height SKÅDIS parts) or crosses discrete split/slot thresholds
 * on +0.002 mm (SKÅDIS boards with `skadisSplitBed`) must be padded on their built local mesh rather
 * than by mutating generator dimensions before mesh construction.
 */

const manifoldHolder = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => manifoldHolder.runtime,
}));

let M: ManifoldToplevel;

function shape(extra: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: extra.id ?? "s1",
    name: extra.name ?? "Shape",
    kind: "box",
    color: "#3366cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    ...extra,
  } as WorkplaneShape;
}

function signedVolume(mesh: MeshData): number {
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a];
    const p1 = mesh.vertices[b];
    const p2 = mesh.vertices[c];
    vol6 +=
      p0[0] * (p1[1] * p2[2] - p1[2] * p2[1])
      + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2])
      + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return Math.abs(vol6) / 6;
}

function meshBoundsY(mesh: MeshData) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of mesh.vertices) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minY, maxY };
}

function hasHorizontalTriangleCovering(mesh: MeshData, yVal: number, px: number, pz: number): boolean {
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a];
    const p1 = mesh.vertices[b];
    const p2 = mesh.vertices[c];
    if (Math.abs(p0[1] - yVal) > 0.01 || Math.abs(p1[1] - yVal) > 0.01 || Math.abs(p2[1] - yVal) > 0.01) continue;
    const v0x = p2[0] - p0[0], v0z = p2[2] - p0[2];
    const v1x = p1[0] - p0[0], v1z = p1[2] - p0[2];
    const v2x = px - p0[0], v2z = pz - p0[2];
    const dot00 = v0x * v0x + v0z * v0z;
    const dot01 = v0x * v1x + v0z * v1z;
    const dot02 = v0x * v2x + v0z * v2z;
    const dot11 = v1x * v1x + v1z * v1z;
    const dot12 = v1x * v2x + v1z * v2z;
    const denom = dot00 * dot11 - dot01 * dot01;
    if (Math.abs(denom) < 1e-12) continue;
    const u = (dot11 * dot02 - dot01 * dot12) / denom;
    const v = (dot00 * dot12 - dot01 * dot02) / denom;
    if (u >= -1e-5 && v >= -1e-5 && u + v <= 1 + 1e-5) return true;
  }
  return false;
}

describe("paddedCutterShape preserves fixed-height and threshold-split parametric shapes (gp24-14)", () => {
  beforeAll(async () => {
    M = await manifoldModule();
    M.setup();
    rememberManifoldRuntime(M);
    manifoldHolder.runtime = Promise.resolve(M);
  });

  it("pads bearing, pulley, Gridfinity, and fixed-height SKÅDIS cutters symmetrically without leaving a top skin on flush cuts", async () => {
    const bf = bearingFootprint({});
    const pf = pulleyFootprint({ pulleyGroove: "gt2" });
    const g2 = gridfinitySize("baseplate", { x: 2, z: 2, y: 1 });
    const gbin = gridfinitySize("bin", { x: 2, z: 2, y: 3 });

    const fixedHeightShapes: Array<{ label: string; target: WorkplaneShape; skinProbe?: [number, number] }> = [
      {
        label: "bearing-608",
        target: shape({ kind: "bearing", width: bf.width, depth: bf.depth, height: bf.height, size: bf.width }),
        skinProbe: [9, 0],
      },
      {
        label: "pulley-gt2",
        target: shape({ kind: "pulley", pulleyGroove: "gt2", width: pf.width, depth: pf.depth, height: pf.height, size: pf.width }),
        skinProbe: [4.5, 0],
      },
      {
        label: "gridfinity-baseplate-2x2",
        target: shape({ kind: "gridfinity", gridfinityType: "baseplate", width: g2.width, depth: g2.depth, height: g2.height, size: g2.width }),
        skinProbe: [0, 0],
      },
      {
        label: "gridfinity-bin-2x2",
        target: shape({ kind: "gridfinity", gridfinityType: "bin", width: gbin.width, depth: gbin.depth, height: gbin.height, size: gbin.width }),
      },
      {
        label: "skadis-rail",
        target: shape({ kind: "skadis", skadisPart: "rail", width: 80, depth: 20, height: 20, size: 80 }),
      },
      {
        label: "skadis-railPeg",
        target: shape({ kind: "skadis", skadisPart: "railPeg", width: 20, depth: 20, height: 20, size: 20 }),
      },
      {
        label: "skadis-tClip",
        target: shape({ kind: "skadis", skadisPart: "tClip", width: 20, depth: 20, height: 20, size: 20 }),
      },
      {
        label: "skadis-openGridSnap",
        target: shape({ kind: "skadis", skadisPart: "openGridSnap", width: 28, depth: 28, height: 8, size: 28 }),
      },
    ];

    for (const { label, target, skinProbe } of fixedHeightShapes) {
      clearUnplacedMeshCache();
      const origMesh = meshForShape(target);
      const origY = meshBoundsY(origMesh);
      const padMesh = meshForShape(paddedCutterShape({ ...target, hole: true }));
      const padY = meshBoundsY(padMesh);
      expect(padY.minY, `${label} minY`).toBeCloseTo(origY.minY - 0.001, 5);
      expect(padY.maxY, `${label} maxY`).toBeCloseTo(origY.maxY + 0.001, 5);

      // Verify flush loose-hole cut opens BOTH top and bottom cleanly (no 0.001 mm top skin).
      if (skinProbe) {
        const host = shape({ id: "host", name: "Host", width: 120, depth: 120, height: origY.maxY - origY.minY, elevation: origY.minY });
        const loose = await exportBodiesWithLooseHoles([host, { ...target, id: "hole", hole: true }]);
        expect(loose.holeCutsFailed, `${label} loose cut failed`).toBe(0);
        expect(hasHorizontalTriangleCovering(loose.meshes[0], origY.maxY, skinProbe[0], skinProbe[1]), `${label} top skin`).toBe(false);
        expect(hasHorizontalTriangleCovering(loose.meshes[0], origY.minY, skinProbe[0], skinProbe[1]), `${label} bottom skin`).toBe(false);
      }
    }

    // Verify flush bearing hole in grouped boolean and targetsToManifoldSolid as well.
    const bearingHole = shape({ id: "bh", kind: "bearing", width: bf.width, depth: bf.depth, height: bf.height, size: bf.width, hole: true });
    const plate = shape({ id: "pl", width: 40, depth: 40, height: bf.height });
    const grouped = await buildGroupedShapeFromSelection([plate, bearingHole]);
    expect(grouped.group).not.toBeNull();
    const groupedMesh = meshForShape(grouped.group!);
    expect(hasHorizontalTriangleCovering(groupedMesh, bf.height, 9, 0)).toBe(false);
    expect(hasHorizontalTriangleCovering(groupedMesh, 0, 9, 0)).toBe(false);

    const created: ReturnType<ManifoldToplevel["Manifold"]["cube"]>[] = [];
    try {
      const solid = targetsToManifoldSolid(M, [plate, bearingHole], created);
      expect(solid).not.toBeNull();
      expect(solid!.status()).toBe("NoError");
      const drawnBearingVol = signedVolume(meshForShape({ ...bearingHole, hole: false }));
      expect(40 * 40 * bf.height - solid!.volume()).toBeCloseTo(drawnBearingVol, 0);
    } finally {
      new Set(created).forEach((s) => s.delete());
    }

    // Tilted bearing (rotationX = 90) extends symmetrically along world Z by +/-0.001 mm too.
    const tilted = shape({ id: "bt", kind: "bearing", width: bf.width, depth: bf.depth, height: bf.height, size: bf.width, rotationX: 90 });
    const tiltedOrig = meshForShape(tilted);
    const tiltedPad = meshForShape(paddedCutterShape({ ...tilted, hole: true }));
    let origMinZ = Infinity, origMaxZ = -Infinity, padMinZ = Infinity, padMaxZ = -Infinity;
    for (const [, , z] of tiltedOrig.vertices) { if (z < origMinZ) origMinZ = z; if (z > origMaxZ) origMaxZ = z; }
    for (const [, , z] of tiltedPad.vertices) { if (z < padMinZ) padMinZ = z; if (z > padMaxZ) padMaxZ = z; }
    expect(padMinZ).toBeCloseTo(origMinZ - 0.001, 5);
    expect(padMaxZ).toBeCloseTo(origMaxZ + 0.001, 5);

    // Self-subtraction (#607): a bearing or Gridfinity copy set to hole removes its own solid completely without sliver walls.
    const solidBearing = shape({ id: "bs", kind: "bearing", width: bf.width, depth: bf.depth, height: bf.height, size: bf.width });
    const selfLoose = await exportBodiesWithLooseHoles([solidBearing, { ...solidBearing, id: "bsh", hole: true }]);
    expect(selfLoose.holeCutsFailed).toBe(0);
    expect(selfLoose.meshes).toHaveLength(0);

    const solidGf = shape({ id: "gfs", kind: "gridfinity", gridfinityType: "baseplate", width: g2.width, depth: g2.depth, height: g2.height, size: g2.width });
    const selfGf = await exportBodiesWithLooseHoles([solidGf, { ...solidGf, id: "gfsh", hole: true }]);
    expect(selfGf.holeCutsFailed).toBe(0);
    expect(selfGf.meshes).toHaveLength(0);
  }, 30_000);

  it("keeps Wall-System open-pattern split counts unchanged in hole role across exact split-bed boundaries", async () => {
    // 256 mm wide with skadisSplitBed 256: drawn is 1 unsplit piece; +0.002 mm previously crossed 256 and split into 2 (+6.8% volume).
    const border256 = shape({
      id: "sk256",
      kind: "skadis",
      skadisPart: "board",
      skadisBoardPattern: "voronoi",
      skadisSplitBed: 256,
      width: 256,
      depth: 5,
      height: 200,
      size: 256,
    });
    // 500 x 300 with skadisSplitBed 256, screwSpacing 120: drawn is 4 pieces (250 + 6 = 256); +0.002 mm jumped to 6 pieces (+4.1% volume).
    const split500 = shape({
      id: "sk500",
      kind: "skadis",
      skadisPart: "board",
      skadisBoardPattern: "mesh",
      skadisSplitBed: 256,
      skadisScrewSpacing: 120,
      width: 500,
      depth: 5,
      height: 300,
      size: 500,
    });

    for (const [label, board] of [["voronoi-256", border256], ["mesh-500-split", split500]] as const) {
      clearUnplacedMeshCache();
      const orig = meshForShape(board);
      const pad = meshForShape(paddedCutterShape({ ...board, hole: true }));
      const origVol = signedVolume(orig);
      const padVol = signedVolume(pad);
      expect(pad.faces.length, `${label} triangle count (topology unchanged)`).toBe(orig.faces.length);
      expect(Math.abs(padVol - origVol) / origVol, `${label} volume drift`).toBeLessThan(0.001);

      // Verify flat (rotationX = 90) flush hole cuts cleanly through a 5 mm plate with no skin and matching removed volume.
      const flatHole = { ...board, id: `${board.id}-flat`, rotationX: 90, elevation: 0, hole: true };
      const flatMesh = meshForShape({ ...flatHole, hole: false });
      const flatY = meshBoundsY(flatMesh);
      const plate = shape({
        id: "host-plate",
        width: board.width + 20,
        depth: board.height + 20,
        height: flatY.maxY - flatY.minY,
        elevation: flatY.minY,
      });
      const hostVol = plate.width * plate.depth * plate.height;
      const loose = await exportBodiesWithLooseHoles([plate, flatHole]);
      expect(loose.holeCutsFailed, `${label} flat loose cut failed`).toBe(0);
      const removedVol = hostVol - signedVolume(loose.meshes[0]);
      expect(Math.abs(removedVol - origVol) / origVol, `${label} flat removed volume`).toBeLessThan(0.002);
    }

    // Solid cache must remain unpadded when a solid follows a padded cutter of the same dimensions.
    clearUnplacedMeshCache();
    const padded = meshForShape(paddedCutterShape({ ...border256, hole: true }));
    const solidAfter = meshForShape(border256);
    expect(meshBoundsY(padded).maxY).toBeCloseTo(200.001, 5);
    expect(meshBoundsY(solidAfter).maxY).toBeCloseTo(200.0, 5);
  }, 30_000);
});
