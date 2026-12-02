import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { buildGroupedShapeFromSelection, manifoldFromMeshData, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The body a cut or a join works with must be the body the editor draws. A box, a ball, a cylinder and a cone are
 * built by the kernel from their numbers instead of from their mesh, which is faster - and was a different body
 * where the two did not agree: a hexagon turned by 30 degrees and narrower than drawn, a large cylinder with fewer
 * sides than its mesh, a cone of an older file without its top radius, a rounded box of an older file as a sharp one.
 */

// The editor loads the kernel from a URL of its own; here a group is cut by the one of node_modules, not by the fallback.
const loader = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => loader.runtime,
}));

let kernel: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  loader.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  kernel = (await loader.runtime) as Awaited<ReturnType<typeof manifoldModule>>;
});

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `test-${kind}`, name: kind, kind, color: "#888888", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...extra } as WorkplaneShape;
}

/** What the kernel's body and the drawn mesh do not share, in cubic millimetres, and the two bodies' triangles. */
function difference(source: WorkplaneShape, asBoxCutter = false) {
  const created: Parameters<typeof shapeToManifoldSolid>[2] = [];
  const built = shapeToManifoldSolid(kernel, source, created, asBoxCutter)!;
  const drawn = manifoldFromMeshData(kernel, meshForShape(source));
  const onlyBuilt = built.subtract(drawn);
  const onlyDrawn = drawn.subtract(built);
  const result = { volume: onlyBuilt.volume() + onlyDrawn.volume(), builtVolume: built.volume(), drawnVolume: drawn.volume(), builtTriangles: built.numTri() };
  [...created, drawn, onlyBuilt, onlyDrawn].forEach((solid) => solid.delete());
  return result;
}

const turned = { rotation: 20, rotationX: 30, rotationZ: 10, x: 5, z: -3, elevation: 2 };

describe("the kernel's own cylinder and cone", () => {
  it("is the prism the mesh draws: its corners in front, as wide and as deep as its fields say", () => {
    for (const sides of [3, 4, 5, 6, 7, 8, 95, 96, 97]) {
      for (const extra of [{}, turned, { ...turned, mirrorX: true }, { hole: true, mirrorZ: true }, { width: 30, depth: 12, size: 30 }, { width: 12, depth: 30, size: 30, ...turned }]) {
        const result = difference(shape("cylinder", { sides, ...extra }));
        expect(result.volume, `${sides} sides ${JSON.stringify(extra)}`).toBeLessThan(0.01);
        expect(result.builtVolume).toBeGreaterThan(100);
      }
    }
    // A hexagon of 20 x 20 fills both: 3/4 of the square, where the kernel's own hexagon of radius 10 holds 0.6495 of it.
    expect(difference(shape("cylinder", { sides: 6 })).builtVolume).toBeCloseTo(3000, 2);
  });

  it("has as many sides as the mesh where none are set, small and large", () => {
    for (const diameter of [2, 6, 20, 80, 200]) {
      const result = difference(shape("cylinder", { width: diameter, depth: diameter, size: diameter }));
      expect(result.volume, `diameter ${diameter}`).toBeLessThan(0.01);
    }
    // 316 sides at 200 mm: two caps of 314 triangles and 632 round the side.
    expect(difference(shape("cylinder", { width: 200, depth: 200, size: 200 })).builtTriangles).toBe(1260);
    for (const extra of [{ width: 40, depth: 20, size: 40 }, { width: 20, depth: 40, size: 40 }, { width: 40, depth: 20, size: 40, ...turned, mirrorZ: true }]) {
      expect(difference(shape("ellipse", extra)).volume, JSON.stringify(extra)).toBeLessThan(0.01);
      expect(difference(shape("cylinder", extra)).volume, JSON.stringify(extra)).toBeLessThan(0.01);
    }
  });

  it("is the cone the mesh draws, pointed, cut off, wider at the top, oval, mirrored and turned", () => {
    const cones: Partial<WorkplaneShape>[] = [
      { baseRadius: 10, topRadius: 0 },
      { baseRadius: 10, topRadius: 4 },
      { baseRadius: 10, topRadius: 10 },
      { baseRadius: 10, topRadius: 15 },
      { baseRadius: 10, topRadius: 4, mirrorY: true },
      { baseRadius: 10, topRadius: 4, ...turned, mirrorX: true },
      { baseRadius: 10, topRadius: 4, hole: true },
      { width: 40, depth: 20, size: 40, baseRadius: 20, topRadius: 5 },
      { width: 20, depth: 40, size: 40, baseRadius: 10, topRadius: 5, ...turned },
      { width: 200, depth: 200, size: 200, baseRadius: 100, topRadius: 30 },
    ];
    for (const cone of cones) {
      for (const sides of [undefined, 3, 5, 6, 8, 95, 96, 97]) {
        const result = difference(shape("cone", { ...cone, sides }));
        expect(result.volume, `${sides} sides ${JSON.stringify(cone)}`).toBeLessThan(0.01);
        expect(result.builtVolume).toBeGreaterThan(100);
      }
    }
  });

  it("keeps the top radius of a cone without a base radius of its own, as older files have it", () => {
    const result = difference(shape("cone", { topRadius: 5, height: 20 }));
    expect(result.volume).toBeLessThan(0.01);
    // A pointed cone of these sizes holds 2094 mm³; cut off at radius 5 it holds 3665, less what 100 sides leave out.
    expect(result.builtVolume).toBeGreaterThan(3650);
    expect(difference(shape("cone", { height: 20 })).builtVolume).toBeLessThan(2100);
  });
});

describe("a box with a rounded radius of an older file", () => {
  const rounded = shape("box", { height: 20, radius: 3 });

  it("is the rounded body the mesh draws, not the kernel's sharp box", () => {
    for (const source of [rounded, { ...rounded, hole: true }, { ...rounded, ...turned }]) {
      const result = difference(source);
      expect(result.volume).toBeLessThan(0.01);
      expect(result.builtVolume).toBeLessThan(7600);
    }
    // Standing straight as a cutter it was taken for a cuboid too.
    expect(difference({ ...rounded, hole: true }, true).volume).toBeLessThan(0.01);
    // A radius of 0, which every box of today carries, is the sharp box.
    expect(difference({ ...rounded, radius: 0 }).builtVolume).toBeCloseTo(8000, 6);
  });

  it("is cut and cuts as the rounded body when grouped with a box", async () => {
    const volumeOf = async (selection: WorkplaneShape[]) => {
      const result = await buildGroupedShapeFromSelection(selection, 200_000);
      expect(result.group?.importedMesh).toBeTruthy();
      expect(result.group!.id).toMatch(/^grouped-manifold-cut/);
      return analyzeTriangleSoup(Array.from(result.group!.importedMesh!.positions)).volume;
    };
    const roundedVolume = difference(rounded).drawnVolume;
    // A square hole through the middle from top to bottom, where top and bottom are flat.
    const slot = shape("box", { id: "slot", hole: true, width: 4, depth: 4, size: 4, height: 30, elevation: -5 });
    expect(await volumeOf([{ ...rounded, id: "body" }, slot])).toBeCloseTo(roundedVolume - 4.002 * 4.002 * 20, 1);
    // The rounded box as the hole, sunk 10 mm into a block from above: its lower half is taken out.
    const block = shape("box", { id: "block", width: 40, depth: 40, size: 40, height: 20 });
    const sunk = { ...rounded, id: "sunk", hole: true, elevation: 10 };
    const taken = 40 * 40 * 20 - (await volumeOf([block, sunk]));
    expect(taken).toBeGreaterThan(roundedVolume / 2 - 1);
    expect(taken).toBeLessThan(roundedVolume / 2 + 10);
  });
});
