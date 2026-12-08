import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A STEP file with one body (Antigravity round 17, point 6): read once through the kernel's XCAF document, it keeps the
 * colour the file gives it - the plain read that followed handed it the import window's - and comes in as the plain
 * read brought it: the same mesh, size and exact body. Against the real kernel.
 */
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedShapesFromStepFile: typeof import("@/lib/stepFileImport").importedShapesFromStepFile;
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;
let kernel: NonNullable<ReturnType<typeof import("@/lib/brepKernel").occtKernel>>;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapesFromStepFile } = await import("@/lib/stepFileImport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  const brepKernel = await import("@/lib/brepKernel");
  await brepKernel.loadBrepWithOcct();
  kernel = brepKernel.occtKernel()!;
});

const shape = (overrides: Partial<WorkplaneShape>) => ({ id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides }) as WorkplaneShape;

const buffer = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

/** The volume of the exact body a shape carries, read back from its STEP text. */
function brepVolume(imported: WorkplaneShape) {
  const body = kernel.importStep(imported.importedMesh!.brepStep!);
  try {
    return kernel.getVolume(body);
  } finally {
    kernel.release(body);
  }
}

/** What a triangle soup amounts to: its triangles, its surface and the volume it closes. */
function meshFacts(positions: readonly number[]) {
  let area = 0;
  let volume = 0;
  for (let index = 0; index < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return { triangles: positions.length / 9, area, volume };
}

/** The new read against the plain one: the same mesh, the same size, the same exact body. */
async function expectAsThePlainRead(fileName: string, data: ArrayBuffer) {
  const plain = await importedShapeFromStep(fileName, data);
  const read = await importedShapesFromStepFile(fileName, data);
  expect(read.assembly).toBe(false);
  expect(read.shapes).toHaveLength(1);
  const [single] = read.shapes;
  expect(single.name).toBe(plain.name);
  for (const key of ["width", "height", "depth"] as const) expect(single[key]).toBeCloseTo(plain[key], 5);
  // The two reads may hand the faces over in another order: compared by what the mesh amounts to.
  const a = meshFacts(single.importedMesh!.positions);
  const b = meshFacts(plain.importedMesh!.positions);
  expect(a.triangles).toBe(b.triangles);
  expect(a.area).toBeCloseTo(b.area, 4);
  expect(a.volume).toBeCloseTo(b.volume, 4);
  expect(brepVolume(single)).toBeCloseTo(brepVolume(plain), 4);
  return { read, plain, triangles: a.triangles };
}

describe("a STEP file with one body", () => {
  it("keeps the colour its file gives it", async () => {
    const { blob } = await exportShapesToStep([shape({ kind: "box", name: "Red", color: "#d12a2a", width: 20, depth: 15, height: 10 })]);
    const { read, plain } = await expectAsThePlainRead("red.step", await blob.arrayBuffer());
    expect(read.colored).toBe(true);
    expect(read.shapes[0].color).toBe("#d12a2a");
    // The plain read knows no colours: the import window's took its place.
    expect(plain.color).toBe("#0098c7");
  }, 60000);

  it("is marked uncoloured when its file gives it no colour, so the import window's colour applies", async () => {
    const box = kernel.makeBox(20, 15, 10);
    try {
      const { read } = await expectAsThePlainRead("plain.step", buffer(kernel.exportStep(box)));
      expect(read.colored).toBe(false);
    } finally {
      kernel.release(box);
    }
  }, 60000);

  it("comes in as finely meshed and placed as the plain read made it, round and turned bodies too", async () => {
    const bodies = [
      shape({ kind: "cylinder", name: "Rod", color: "#2a8f3c", width: 8, depth: 8, height: 40 }),
      shape({ kind: "sphere", name: "Ball", width: 30, depth: 30, height: 30 }),
      shape({ kind: "cone", name: "Cone", width: 20, depth: 20, height: 25, rotationX: 30, rotation: 20 }),
      shape({ kind: "roundedBox", name: "Soap", width: 60, depth: 30, height: 12, cornerFillet: 4, topBottomFillet: 2 }),
      shape({ kind: "torus", name: "Ring", width: 50, depth: 50, height: 10, x: 40, z: -25, elevation: 7 }),
    ];
    for (const body of bodies) {
      const { blob } = await exportShapesToStep([body]);
      const { triangles } = await expectAsThePlainRead(`${body.name}.step`, await blob.arrayBuffer());
      expect(triangles, body.name).toBeGreaterThan(0);
    }
  }, 120000);

  it("leaves a file of several bodies an assembly, as before", async () => {
    const { blob } = await exportShapesToStep([
      shape({ kind: "box", name: "Left", color: "#d12a2a", x: -20 }),
      shape({ kind: "box", name: "Right", color: "#2a8f3c", x: 20 }),
    ]);
    const read = await importedShapesFromStepFile("two.step", await blob.arrayBuffer());
    expect(read.assembly).toBe(true);
    expect(read.colored).toBeUndefined();
    expect(read.shapes.map((part) => part.color).sort()).toEqual(["#2a8f3c", "#d12a2a"]);
  }, 60000);
});
