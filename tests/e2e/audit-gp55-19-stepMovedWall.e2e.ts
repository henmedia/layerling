import { afterEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A body with a free wall moved by growing it, on its way into a STEP file. Its wall is written out there, and its flat faces
 * with it, and the kernel took 40 seconds for the one volume that tells a body from a speck, and as long for each measure of
 * a round hole through it.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: OcctKernel | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

/** An upright block, 44 x 34 x 30 mm with its back wall a free curve, as growing it by 2 mm left it. */
async function grownBlock(cad: OcctKernel): Promise<WorkplaneShape> {
  const { offsetSolid } = await import("@/lib/cadShell");
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  const body = offsetSolid(cad, cad.extrude(cad.makeFace(outline), 0, 30, 0), 2, false, "sharp");
  const box = cad.getBoundingBox(body);
  const [width, depth, height] = [box.xmax - box.xmin, box.zmax - box.zmin, box.ymax - box.ymin];
  const [x, z] = [(box.xmin + box.xmax) / 2, (box.zmin + box.zmax) / 2];
  const { positions, indices } = cad.tessellate(cad.copy(body), { linearDeflection: 0.05, angularDeflection: 0.2 });
  return {
    id: "block", name: "Block", kind: "mesh", color: "#0098c7", x, z, elevation: box.ymin, size: Math.max(width, depth), width, depth, height, rotation: 0,
    cadBrep: cad.toBREP(body),
    cadBrepFrame: { x, z, elevation: box.ymin, width, depth, height },
    importedMesh: { positions: Array.from(positions, (value, at) => value - [x, box.ymin, z][at % 3]), indices: Array.from(indices), baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: indices.length / 3 },
  } as unknown as WorkplaneShape;
}

describe("a body with a moved free wall in the STEP export", () => {
  afterEach(() => vi.restoreAllMocks());

  it("goes into the file, alone and with a round hole, without the kernel's volume over that wall", async () => {
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    const { exportShapesToStep } = await import("@/lib/stepExport");
    await loadBrepWithOcct();
    const cad = occtKernel()!;
    const block = await grownBlock(cad);
    const hole = { id: "hole", name: "Hole", kind: "cylinder", color: "#0098c7", x: 0, z: 0, elevation: -10, size: 6, width: 6, depth: 6, height: 60, rotation: 0, hole: true } as WorkplaneShape;
    const group = { ...block, id: "group", name: "Group", kind: "group", cadBrep: undefined, cadBrepFrame: undefined, importedMesh: undefined, groupedShapes: [block, hole] } as WorkplaneShape;
    const real = cad.getVolume.bind(cad);
    let asked = 0;
    const isHeavy = (face: ShapeHandle) => {
      if (cad.surfaceType(face) !== "bspline") return false;
      const data = cad.surfaceData(face);
      return data.kind === "bspline" && data.bspline.poles.length * data.bspline.poles[0].length > 2000;
    };
    vi.spyOn(cad, "getVolume").mockImplementation((shape) => {
      if (!cad.getSubShapes(shape, "face").some(isHeavy)) return real(shape);
      asked += 1;
      // What the block holds, near enough: the real figure takes the kernel 40 seconds.
      return 51_700;
    });
    // Nor its surface, when the file is read back (audit gp55-42): 20 seconds for each of the two bodies held against each other.
    const surface = vi.spyOn(cad, "getSurfaceArea").mockReturnValue(7_000);
    for (const shapes of [[block], [group]]) {
      const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
      expect(skipped).toEqual([]);
      expect(exportedCount).toBe(1);
      const text = await blob.text();
      expect(text.match(/MANIFOLD_SOLID_BREP/g)).toHaveLength(1);
      expect(asked).toBe(0);
      expect(surface).not.toHaveBeenCalled();
      // The round hole is in the file, and only where it was asked for: its wall is the one cylinder there.
      expect(text.includes("CYLINDRICAL_SURFACE")).toBe(shapes[0] === group);
    }
  });
});
