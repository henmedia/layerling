import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { OcctKernel } from "occt-wasm";
import { groupedShape } from "@/lib/editorBooleans";
import { stepSourceForShape } from "@/lib/stepExport";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Round 16, point 3. (a) A tube whose bore cuts as a hole (#892), grouped: the editor cuts its group with the bore
 * (splitBoreTube), so the plate it stands in gets the hole; the STEP file had the plate whole. The bore passes the
 * tube's own bundle mates by (#646), and a tube on the plate, not grouped, cuts nothing, as in the STL. (b) A body whose
 * treated edges keep their size when it is resized ("preserve") is drawn 9-sliced; the STEP file stretched its stored
 * B-Rep, the fillets going oval and the volume short.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let kernel: OcctKernel;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel() as unknown as OcctKernel;
});

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

async function exported(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

const bundleOf = (parts: WorkplaneShape[]) => ({ ...groupedShape(parts)!, name: "Bundle", groupOperation: "bundle" }) as WorkplaneShape;
// 20 x 20 x 10: 4000 mm3.
const plate = () => shape({ id: "plate", name: "Plate", width: 20, depth: 20, size: 20, height: 10 });
// Outer 10, wall 2, so a bore of 6, standing through the plate: 30 high, from -10.
const tube = () => shape({ id: "tube", name: "Tube", kind: "tube", width: 10, depth: 10, size: 10, height: 30, elevation: -10, bevel: 2, tubeBoreHole: true });
const TUBE = Math.PI * (25 - 9) * 30;
const BORE_IN_PLATE = Math.PI * 9 * 10;

describe("STEP: a grouped tube's bore cuts as a hole (#892), as the editor cuts the group", () => {
  it("cuts the plate the tube stands in", async () => {
    const { volume, skipped, exportedCount } = await exported([groupedShape([plate(), tube()])!]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(2);
    expect(volume).toBeCloseTo(4000 - BORE_IN_PLATE + TUBE, 1);
  });

  it("leaves a tube on the plate, not grouped, cutting nothing, as the STL does", async () => {
    const { volume } = await exported([plate(), tube()]);
    expect(volume).toBeCloseTo(4000 + TUBE, 1);
  });

  it("passes the tube's bundle mates by, and still cuts what the bundle is grouped with (#646)", async () => {
    // 4 x 4 x 10 inside the bore: 160 mm3 that the bore must not take.
    const mate = shape({ id: "mate", name: "Mate", width: 4, depth: 4, size: 4, height: 10 });
    const { volume, skipped } = await exported([groupedShape([bundleOf([tube(), mate]), plate()])!]);
    expect(skipped).toEqual([]);
    expect(volume).toBeCloseTo(4000 - BORE_IN_PLATE + TUBE + 160, 1);
  });

  it("cuts a tube it runs into in a T-junction, and not its own tube", async () => {
    // A second tube lying along x, its end in the standing one's middle; its bore of 4 opens the standing tube's wall.
    const lying = shape({ id: "lying", name: "Lying", kind: "tube", width: 8, depth: 8, size: 8, height: 30, x: 15, elevation: 1, rotationZ: 90, bevel: 2, tubeBoreHole: true });
    const alone = await exported([groupedShape([tube(), { ...lying, tubeBoreHole: undefined }])!]);
    const cut = await exported([groupedShape([tube(), lying])!]);
    expect(cut.skipped).toEqual([]);
    // The lying tube's bore (r 2) through one wall of the standing tube (r 3 to 5): a little under 2 * pi * 4 mm3, and the
    // standing tube's bore takes the end of the lying tube's wall inside it.
    expect(alone.volume - cut.volume).toBeGreaterThan(15);
    expect(cut.volume).toBeGreaterThan(TUBE);
  });
});

/** A 20 mm cube with all edges filleted r 3, baked as the edge tool leaves it, then resized to `size`, its edges kept. */
function preservedFilletBox(size: { width: number; depth: number; height: number }, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const box = kernel.makeBox(20, 20, 20);
  const moved = kernel.translate(box, -10, 0, -10);
  const filleted = kernel.fillet(moved, kernel.getSubShapes(moved, "edge"), 3);
  const cadBrep = kernel.toBREP(filleted);
  const mesh = kernel.tessellate(filleted, { linearDeflection: 0.01, angularDeflection: 0.1 });
  const positions: number[] = [];
  for (const index of mesh.indices) positions.push(mesh.positions[index * 3], mesh.positions[index * 3 + 1], mesh.positions[index * 3 + 2]);
  kernel.release(box);
  kernel.release(moved);
  kernel.release(filleted);
  return shape({
    id: "rounded",
    name: "Rounded",
    kind: "mesh",
    width: size.width,
    depth: size.depth,
    size: Math.max(size.width, size.depth),
    height: size.height,
    elevation: 0,
    importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 20, triangleCount: positions.length / 9 },
    cadBrep,
    cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 },
    edgeTreatments: [{ kind: "fillet", amount: 3, edgeCount: 12 }],
    edgeResizeMode: "preserve",
    ...extra,
  } as Partial<WorkplaneShape>);
}

/** The exact rounded box: the inner box grown by a ball of radius r. */
function roundedBoxVolume(a: number, b: number, c: number, r: number) {
  const [x, y, z] = [a - 2 * r, b - 2 * r, c - 2 * r];
  return x * y * z + 2 * r * (x * y + y * z + z * x) + Math.PI * r * r * (x + y + z) + (4 / 3) * Math.PI * r ** 3;
}

describe("STEP: a body resized with its treated edges kept goes out as drawn, not stretched", () => {
  it("keeps the fillets round when stretched to 80 x 20 x 20", async () => {
    const { volume, skipped } = await exported([preservedFilletBox({ width: 80, depth: 20, height: 20 })]);
    expect(skipped).toEqual([]);
    expect(volume).toBeCloseTo(roundedBoxVolume(80, 20, 20, 3), 0);
  });

  it("does so turned and mirrored too", async () => {
    const { volume, skipped } = await exported([preservedFilletBox({ width: 40, depth: 30, height: 25 }, { rotation: 30, rotationX: 15, mirrorX: true })]);
    expect(skipped).toEqual([]);
    expect(volume).toBeCloseTo(roundedBoxVolume(40, 30, 25, 3), 0);
  });

  it("goes out from its stored B-Rep as before when not resized, and the object list still calls it exact", async () => {
    const unresized = preservedFilletBox({ width: 20, depth: 20, height: 20 });
    expect(stepSourceForShape(unresized)).toBe("baked");
    expect(stepSourceForShape(preservedFilletBox({ width: 80, depth: 20, height: 20 }))).toBe("baked");
    const { volume } = await exported([unresized]);
    expect(volume).toBeCloseTo(roundedBoxVolume(20, 20, 20, 3), 2);
  });
});
