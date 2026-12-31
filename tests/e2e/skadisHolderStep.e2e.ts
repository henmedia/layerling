import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, stepBody, stepSourceForShape } from "./exactBodyChecks";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape, hasExactSinceMeshNumberedPart } from "@/lib/cadProfileExtrusion";
import { createSkadisGeometry, type SkadisGeometryOptions } from "@/lib/skadisGeometry";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { bodyFromPositions, holder, initSkadisManifold, thickestDifference } from "./helpers/skadisHolderHarness";

/** Set, the builder of the exact bodies fails, as the kernel does on a body it cannot build. */
const builder = vi.hoisted(() => ({ fails: false }));
vi.mock("@/lib/skadisSolid", async (original) => {
  const real = await original<typeof import("@/lib/skadisSolid")>();
  return { ...real, skadisPartSolid: (...args: Parameters<typeof real.skadisPartSolid>) => {
    if (builder.fails) throw new Error("The box came out as 2 solids or is not valid");
    return real.skadisPartSolid(...args);
  } };
});

let m: ManifoldToplevel;
beforeAll(async () => {
  m = await initSkadisManifold();
});

const body = (positions: ArrayLike<number>, indices?: Uint32Array) => bodyFromPositions(m, positions, indices);

const shape = (options: SkadisGeometryOptions, changes: Partial<WorkplaneShape> = {}): WorkplaneShape =>
  ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "skadis")!), hole: false, ...options, ...changes }) as WorkplaneShape;
const meshVolume = (options: SkadisGeometryOptions) => {
  const geometry = createSkadisGeometry(options);
  const volume = body(geometry.getAttribute("position").array).volume();
  geometry.dispose();
  return volume;
};

describe("the Nordic Box and the Nordic Cup in STEP files", () => {
  const box = holder("bin", { skadisDividersX: 1, skadisSnapLock: true });
  const cup = holder("cup", { skadisNotchFront: true });

  it.each([["box", box], ["cup", cup]] as const)("writes the %s, turned and mirrored too", async (_, options) => {
    for (const changes of [{}, { rotation: 30, rotationX: 20, mirrorX: true, elevation: 4 }]) {
      const part = shape(options, changes);
      expect(stepSourceForShape(part)).toBe("enclosure");
      const solid = await stepBody([part]);
      expect(cad.isValid(solid)).toBe(true);
      expect(Math.abs(cad.getVolume(solid) / meshVolume(options) - 1)).toBeLessThan(0.003);
    }
  }, 60_000);

  it("writes a box with its loose insert, and a cup as a hole, on the plate and in a group", async () => {
    const loose = holder("bin", { skadisDividersX: 2, skadisDividersZ: 1, skadisDividerInsert: true });
    expect(Math.abs(cad.getVolume(await stepBody([shape(loose)])) / meshVolume(loose) - 1)).toBeLessThan(0.003);
    // The block stands round the whole cup, so it loses exactly the cup.
    const block = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), hole: false, x: 0, z: 0, elevation: 0, width: 100, depth: 100, height: 60 } as WorkplaneShape;
    const hole = shape(cup, { x: 0, z: 0, elevation: 5, hole: true });
    const group = { ...block, id: "group", kind: "mesh", name: "Group", groupedShapes: [block, hole] } as WorkplaneShape;
    for (const design of [[block, hole], [group]]) expect(Math.abs(600_000 - cad.getVolume(await stepBody(design)) - meshVolume(cup))).toBeLessThan(meshVolume(cup) * 0.003);
  }, 60_000);

  /** The STEP file of this design against the same design as it is drawn: place, turn, mirroring and form. */
  const asDrawn = async (part: WorkplaneShape, tolerance = 0.05) => {
    const what = JSON.stringify({ ...part, importedMesh: undefined, groupedShapes: part.groupedShapes?.length });
    const mesh = meshForShape(part);
    const drawn = body(mesh.vertices.flat(), Uint32Array.from(mesh.faces.flat()));
    const solid = await stepBody([part]);
    expect(cad.isValid(solid), what).toBe(true);
    const { positions, indices } = cad.tessellate(solid, { linearDeflection: 0.01, angularDeflection: 0.2 });
    // A STEP file has z up: back into the editor's axes.
    const turned = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) turned.set([positions[i], positions[i + 2], -positions[i + 1]], i);
    const file = body(turned, indices);
    expect(file.volume(), what).toBeGreaterThan(0);
    expect(thickestDifference(drawn, file), what).toBeLessThan(tolerance);
  };

  it("puts them where they are drawn: a one-sided box and cup and one below its least size, turned, tilted and mirrored", async () => {
    const parts = [
      holder("bin", { skadisNotchLeft: true, skadisSnapLock: true }),
      holder("cup", { width: 80, skadisNotchLeft: true, skadisHookMarks: "HP" }),
      // Built 1.6 mm deeper than it is stored, round its own middle.
      holder("bin", { width: 60, height: 40, holder: 5, skadisLabel: true, skadisSnapLock: true, skadisNotchLeft: true }),
      { ...holder("cup", { skadisNotchRight: true }), width: 6, height: 8, depth: 11 },
    ];
    for (const options of parts) for (const changes of [{}, { rotation: 30, rotationX: 20, rotationZ: 70 }, { mirrorX: true, rotation: 40 }, { mirrorY: true, mirrorZ: true, rotationX: 90 }]) {
      await asDrawn(shape(options, { x: 12, z: -7, elevation: 9, ...changes }));
    }
  }, 120_000);

  it("writes them in a group as the group is drawn, also stretched, turned and mirrored", async () => {
    const foot = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), id: "foot", hole: false, x: 0, z: 0, elevation: 0, width: 50, depth: 40, height: 5 } as WorkplaneShape);
    for (const options of [holder("bin", { skadisSnapLock: true, skadisNotchLeft: true, skadisCornerRadius: 8 }), holder("cup", { skadisNotchLeft: true })]) {
      const { group } = await buildGroupedShapeFromSelection([foot, canonicalizeShape(shape(options, { id: "holder", x: 0, z: 0, elevation: 0 }))], 1_000_000);
      for (const [x, y, z] of [[1, 1, 1], [1.5, 1.5, 1.5], [1.5, 0.7, 1.4]]) {
        const stretched = canonicalizeShape({ ...group!, width: group!.width * x, height: group!.height * y, depth: group!.depth * z, rotation: 25, mirrorX: true });
        await asDrawn(stretched, 0.1);
      }
    }
  }, 120_000);

  it("leaves out only the holder when its body cannot be built", async () => {
    const plate = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), hole: false, x: 200 } as WorkplaneShape;
    const { exportShapesToStep } = await import("@/lib/stepExport");
    builder.fails = true;
    try {
      const { exportedCount, skipped } = await exportShapesToStep([plate, shape(box)]);
      expect(exportedCount).toBe(1);
      expect(skipped.map((entry) => entry.name)).toEqual([shape(box).name]);
    } finally {
      builder.fails = false;
    }
  }, 60_000);

  it("leaves the edge tools the mesh, whose edges saved treatments have numbered", () => {
    for (const options of [box, cup]) {
      expect(cadModifierEnclosureForShape(shape(options))).toBeNull();
      expect(hasExactSinceMeshNumberedPart(shape(options))).toBe(false);
      expect(cadModifierEnclosureForShape(shape(options), { forStep: true })?.kind).toBe("skadis");
    }
  });
});
