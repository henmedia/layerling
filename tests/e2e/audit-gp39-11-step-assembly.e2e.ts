import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      ready = null;
      raw = null;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let importedStepFileWithXcaf: typeof import("@/lib/stepAssemblyImport").importedStepFileWithXcaf;
let occtKernel: typeof import("@/lib/brepKernel").occtKernel;
let loadBrepWithOcct: typeof import("@/lib/brepKernel").loadBrepWithOcct;

beforeAll(async () => {
  ({ importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport"));
  ({ occtKernel, loadBrepWithOcct } = await import("@/lib/brepKernel"));
  await loadBrepWithOcct();
}, 60_000);

describe("Audit gp39-11: STEP assembly colours and handle hygiene", () => {
  it("inherits a sub-assembly instance colour onto uncoloured children without bleeding across sibling instances", async () => {
    const kernel = occtKernel()!;
    const doc = kernel.createXCAFDocument();
    const boxA = kernel.makeBox(10, 10, 10);
    const boxB = kernel.makeBox(10, 10, 10);
    const boxSub = kernel.makeBox(5, 5, 5);
    const boxTop = kernel.makeBox(2, 2, 2);
    const p1 = doc.addShape(boxA, { name: "PartA" });
    const p2 = doc.addShape(boxB, { name: "PartB", color: [0, 1, 0] });
    const sub = doc.addShape(boxSub, { name: "SubRoot" });
    doc.addReference(sub, p1, { name: "ChildA", matrix: [1, 0, 0, 15, 0, 1, 0, 0, 0, 0, 1, 0] });
    doc.addReference(sub, p2, { name: "ChildB", matrix: [1, 0, 0, 30, 0, 1, 0, 0, 0, 0, 1, 0] });
    const top = doc.addShape(boxTop, { name: "Top" });
    doc.addReference(top, sub, { name: "RedSub", color: [1, 0, 0], matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] });
    doc.addReference(top, sub, { name: "BlueSub", color: [0, 0, 1], matrix: [1, 0, 0, 0, 0, 1, 0, 30, 0, 0, 1, 0] });
    const stepText = doc.exportSTEP();
    doc.close();
    for (const h of [boxA, boxB, boxSub, boxTop]) kernel.release(h);

    const beforeHandles = kernel.shapeCount;
    const result = await importedStepFileWithXcaf("subcolor.step", new TextEncoder().encode(stepText).buffer);
    expect(kernel.shapeCount).toBe(beforeHandles);
    expect(result).not.toBeNull();
    expect(result!.assembly).toBe(true);

    // Pair each imported shape with its sub-assembly branch name from tree.
    const byBranch = result!.shapes.map((shape, index) => ({
      branch: result!.tree![index].map((level) => level.name).join("/"),
      name: shape.name,
      color: shape.color,
    }));

    expect(byBranch.find((entry) => entry.branch.includes("RedSub") && entry.name === "SubRoot")?.color).toBe("#ff0000");
    expect(byBranch.find((entry) => entry.branch.includes("RedSub") && entry.name === "ChildA")?.color).toBe("#ff0000");
    // Explicit colour on PartB still overrides the inherited assembly colour.
    expect(byBranch.find((entry) => entry.branch.includes("RedSub") && entry.name === "ChildB")?.color).toBe("#00ff00");

    expect(byBranch.find((entry) => entry.branch.includes("BlueSub") && entry.name === "SubRoot")?.color).toBe("#0000ff");
    expect(byBranch.find((entry) => entry.branch.includes("BlueSub") && entry.name === "ChildA")?.color).toBe("#0000ff");
    expect(byBranch.find((entry) => entry.branch.includes("BlueSub") && entry.name === "ChildB")?.color).toBe("#00ff00");
  }, 60_000);
});
