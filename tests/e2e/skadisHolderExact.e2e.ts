import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type Manifold as Body, type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, stepBody, stepSourceForShape } from "./exactBodyChecks";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { cadModifierEnclosureForShape, hasExactSinceMeshNumberedPart } from "@/lib/cadProfileExtrusion";
import { createSkadisGeometry, skadisCadPart, skadisCupPlateWidth, skadisDepthForHolder, type SkadisGeometryOptions } from "@/lib/skadisGeometry";
import { skadisPartSolid } from "@/lib/skadisSolid";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/** Set, the builder of the exact bodies fails, as the kernel does on a body it cannot build. */
const builder = vi.hoisted(() => ({ fails: false }));
vi.mock("@/lib/skadisSolid", async (original) => {
  const real = await original<typeof import("@/lib/skadisSolid")>();
  return { ...real, skadisPartSolid: (...args: Parameters<typeof real.skadisPartSolid>) => {
    if (builder.fails) throw new Error("The box came out as 2 solids or is not valid");
    return real.skadisPartSolid(...args);
  } };
});

/*
 * The Nordic Box and the Nordic Cup as exact bodies for STEP files. Each is held against its mesh by what one has and the
 * other has not: only the slivers between chords and true arcs may be left, so a notch, a divider or a tongue in the
 * wrong place shows, which volume and outer size alone would miss.
 */
let m: ManifoldToplevel;
beforeAll(async () => {
  m = await manifoldModule();
  m.setup();
  rememberManifoldRuntime(m);
});

type Options = Partial<SkadisGeometryOptions> & { holder?: number };
const holder = (skadisPart: "bin" | "cup", { holder: deep = 50, ...options }: Options = {}): SkadisGeometryOptions =>
  ({ width: 60, height: 50, depth: skadisDepthForHolder(deep, options.skadisClearance), skadisClearance: 0.2, skadisFillet: 1, skadisPart, ...options }) as SkadisGeometryOptions;

function body(positions: ArrayLike<number>, indices?: Uint32Array): Body {
  const mesh = new m.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: indices ?? Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new m.Manifold(mesh);
}

/** How thick the thickest piece is that only one of the two has: twice its volume over its surface. */
function thickestDifference(a: Body, b: Body) {
  let thickest = 0;
  for (const rest of [a.subtract(b), b.subtract(a)]) for (const piece of rest.decompose()) if (piece.volume() > 0.05) thickest = Math.max(thickest, (2 * piece.volume()) / piece.surfaceArea());
  return thickest;
}

function compare(options: SkadisGeometryOptions) {
  const what = JSON.stringify(options);
  const geometry = createSkadisGeometry(options);
  const mesh = body(geometry.getAttribute("position").array);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const mark = cad.checkpoint();
  try {
    const solid = skadisPartSolid(cad, skadisCadPart(options)!);
    expect(cad.isValid(solid), what).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, what).toBe(mesh.decompose().length);
    const own = cad.getBoundingBox(solid, { precise: true });
    for (const [a, b] of [[own.xmin, box.min.x], [own.xmax, box.max.x], [own.ymin, box.min.y], [own.ymax, box.max.y], [own.zmin, box.min.z], [own.zmax, box.max.z]]) expect(Math.abs(a - b), what).toBeLessThan(0.02);
    const drawn = cad.tessellate(solid, { linearDeflection: 0.01, angularDeflection: 0.2 });
    const exact = body(drawn.positions, drawn.indices);
    expect(exact.status(), what).toBe("NoError");
    expect(thickestDifference(mesh, exact), what).toBeLessThan(0.05);
  } finally {
    cad.releaseSince(mark);
    geometry.dispose();
  }
}

const boxes: Options[] = [
  {},
  { skadisCornerRadius: 0, skadisFillet: 0 },
  { width: 24, height: 20, holder: 40, skadisCornerRadius: 20 },
  { width: 90, height: 95, skadisHookEveryRow: true, skadisWall: 6, skadisRound: 1.5, skadisClearance: 0.5 },
  { width: 110, height: 60, skadisHookMarks: "HP-/P-H", skadisNotchFront: true, skadisNotchLeft: true, skadisNotchRight: true, skadisNotchWidth: 24, skadisNotchDepth: 12 },
  { skadisDividersX: 2, skadisDividersZ: 1, skadisNotchFront: true, skadisNotchLeft: true, skadisCornerRadius: 12 },
  { skadisDividersX: 1, skadisDividersZ: 1, skadisDividerInsert: true, skadisDividerThickness: 2.4, skadisDividerHeight: 30, skadisNotchLeft: true, skadisNotchFront: true, skadisNotchDepth: 30 },
  { width: 80, skadisLabel: true, skadisLabelThickness: 1.5, skadisDividersX: 3 },
  { holder: 5, skadisWall: 6 },
  { skadisSnapLock: true },
  { skadisSnapLock: true, width: 10, height: 20, holder: 5 },
  { skadisSnapLock: true, width: 90, holder: 21, skadisCornerRadius: 12, skadisLabel: true },
  { skadisSnapLock: true, width: 60, holder: 9, skadisWall: 1.2, skadisCornerRadius: 11, skadisNotchFront: true, skadisDividersX: 1 },
  // Two hooks spread over four slots, and one in the middle of two (Discussion #3172).
  { width: 130, height: 60, skadisHookCount: 2 },
  { skadisSnapLock: true, width: 60, skadisHookCount: 1 },
];
const cups: Options[] = [
  {},
  { width: 50 },
  { width: 50, holder: 80, skadisFloor: 0 },
  { width: 110, height: 95, skadisWall: 3, skadisHookEveryRow: true, skadisRound: 1 },
  { width: 90, skadisNotchFront: true, skadisNotchLeft: true, skadisNotchRight: true, skadisNotchWidth: 16, skadisNotchDepth: 30 },
  { width: 16, holder: 12 },
  { width: 16, holder: 5, skadisWall: 0.8 },
  { width: 100, holder: 5, skadisWall: 0.8 },
  { width: 60, holder: 5, skadisWall: 8 },
  { skadisSnapLock: true, skadisNotchFront: true },
  { skadisSnapLock: true, width: 30, holder: 6, skadisNotchFront: true },
  // Its front notch takes the skin beside the plate too (skadisCupNotchBeside).
  { skadisSnapLock: true, width: 30, height: 40, holder: 5.8, skadisWall: 1.6, skadisNotchFront: true, skadisNotchWidth: 22 },
  { skadisSnapLock: true, width: 100, holder: 5, skadisWall: 1 },
  { skadisSnapLock: true, width: 100, height: 70, holder: 40, skadisHookMarks: "PH-/HPP", skadisRound: 0.6 },
  { width: 100, skadisHookCount: 1 },
  { skadisSnapLock: true, width: 100, height: 70, holder: 40, skadisHookCount: 2, skadisRound: 0.6 },
];

describe("the Nordic Box and the Nordic Cup as exact bodies", () => {
  it("builds the box as its mesh, with every setting", () => {
    for (const options of boxes) compare(holder("bin", options));
  }, 180_000);

  it("builds the cup as its mesh, with every setting", () => {
    for (const options of cups) compare(holder("cup", options));
  }, 180_000);

  it("keeps the wall of an oval cup true where a notch cuts it, in programs that draw the STEP file with this kernel", () => {
    // With each wall as one face it was drawn 100 mm³ too thick, up to 0.15 mm.
    const options = holder("cup", { width: 111.98, height: 24.69, depth: 62.83, skadisClearance: 0.05, skadisWall: 7.13, skadisFloor: 0, skadisNotchFront: true, skadisNotchWidth: 12.96, skadisNotchDepth: 11.35 });
    compare(options);
  }, 60_000);

  it("starts the front notch before the back of a shallow cup with the snap lock also where no hook has a tongue", () => {
    // Hooks set by hand with none in the top row: no tongue, but the back is as thick as with one. The notch was cut
    // up to 1.27 mm into it.
    for (const skadisHookMarks of ["P", "--", "-/H"]) for (const more of [{ width: 40, holder: 5, skadisWall: 0.8 }, { width: 30, holder: 5.8, skadisWall: 1.6 }]) {
      compare(holder("cup", { height: 40, skadisSnapLock: true, skadisNotchFront: true, skadisNotchWidth: 22, skadisHookMarks, ...more }));
    }
    // A box's loose insert stands wholly in front of that back, so its notch comes out the same either way.
    for (const skadisHookMarks of ["P", "--"]) for (const deep of [7, 12]) {
      compare(holder("bin", { holder: deep, skadisWall: 0.8, skadisSnapLock: true, skadisHookMarks, skadisNotchFront: true, skadisNotchLeft: true, skadisDividersX: 1, skadisDividerInsert: true }));
    }
  }, 120_000);

  it("builds a cup whose round wall meets the plate's side or front to a hair", () => {
    // Strips and steps of less than a hundred-thousandth of a millimetre threw, and the cup was left out of the file.
    const width = 100, skadisWall = 6;
    const half = skadisCupPlateWidth(width, 0.2) / 2;
    const meets = (2 * skadisWall) / (1 + Math.sqrt(1 - (half / (width / 2)) ** 2));
    for (const deep of [meets, meets + 5e-8, meets + 1e-7]) compare(holder("cup", { width, height: 40, skadisWall, holder: deep }));
    // The same for its inner wall, on a cup with the snap lock's 4 mm back.
    const slope = Math.sqrt(1 - (skadisCupPlateWidth(30, 0.2, true) / 2 / 13.4) ** 2);
    compare(holder("cup", { width: 30, height: 40, skadisWall: 1.6, skadisSnapLock: true, skadisHookMarks: "-", holder: (2 * (4 + 1.6 * slope)) / (1 + slope) + 1e-7 }));
    for (const hair of [5e-7, 2e-6, 1e-5]) compare(holder("cup", { width: 20 + 2 * hair, height: 40, skadisWall: 2, holder: 5 }));
  }, 120_000);

  it("keeps a part with very many hooks a mesh", () => {
    expect(skadisCadPart(holder("bin", { width: 400, height: 400, skadisHookEveryRow: true }))).toBeNull();
    expect(skadisCadPart(holder("bin", { width: 400, height: 100 }))).not.toBeNull();
  });
});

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
