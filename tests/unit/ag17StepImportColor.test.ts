// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A STEP file with one body (Antigravity round 17, point 6): the colour its file gives it stays, as with OBJ and 3MF; the
 * colour chosen in the import window is for a body without one (Discussion #2079). The read itself is the geometry
 * worker's, stood in for here; tests/e2e/ag17StepSingleBody.e2e.ts reads real files.
 */
const read = vi.hoisted(() => ({ colored: false as boolean | undefined }));

vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<typeof import("@/lib/geometryWorker")>()),
  importedShapesFromStepOffThread: async () => ({
    shapes: [{ id: "step-1", name: "part", kind: "mesh", color: read.colored ? "#d12a2a" : "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape],
    assembly: false,
    colored: read.colored,
  }),
}));

const { importModelFiles } = await import("@/lib/modelImport");
const { storeImportColor } = await import("@/lib/importPreferences");

const stepFile = () => new File(["ISO-10303-21;"], "part.step", { type: "model/step" });

describe("a STEP file with one body and the import colour", () => {
  beforeEach(() => {
    window.localStorage.clear();
    storeImportColor("#ffffff");
  });

  it("keeps the colour its file gives it", async () => {
    read.colored = true;
    const result = (await importModelFiles([stepFile()]))!;
    expect(result.shapes.map((shape) => shape.color)).toEqual(["#d12a2a"]);
  });

  it("takes the import window's colour when its file gives it none", async () => {
    read.colored = false;
    const result = (await importModelFiles([stepFile()]))!;
    expect(result.shapes.map((shape) => shape.color)).toEqual(["#ffffff"]);
  });

  it("takes it as before from a read that says nothing about colour", async () => {
    read.colored = undefined;
    const result = (await importModelFiles([stepFile()]))!;
    expect(result.shapes.map((shape) => shape.color)).toEqual(["#ffffff"]);
  });
});
