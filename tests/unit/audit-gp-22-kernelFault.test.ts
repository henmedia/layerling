import { beforeEach, describe, expect, it, vi } from "vitest";

const kernel = vi.hoisted(() => ({
  checkpoint: vi.fn(() => 7),
  releaseSince: vi.fn(),
  current: true,
}));
const dropOcctKernel = vi.hoisted(() => vi.fn(() => {
  kernel.current = false;
}));
const brep = vi.hoisted(() => ({
  getKernel: vi.fn(),
}));

vi.mock("@/lib/brepKernel", () => ({
  loadBrepWithOcct: async () => brep,
  occtKernel: () => (kernel.current ? kernel : null),
  dropOcctKernel,
}));

const { exportShapesToStep, StepExportEmptyError } = await import("@/lib/stepExport");

describe("stepExport and a WASM memory fault in releaseSince", () => {
  beforeEach(() => {
    kernel.checkpoint.mockClear();
    kernel.releaseSince.mockReset();
    kernel.current = true;
    dropOcctKernel.mockClear();
  });

  // Until gp33-01 the memory fault took the place of the export's own error; a finished file was lost to it as well.
  it("drops the kernel on a WASM memory fault from releaseSince and keeps the export's own error", async () => {
    kernel.releaseSince.mockImplementationOnce(() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    });

    await expect(exportShapesToStep([])).rejects.toBeInstanceOf(StepExportEmptyError);
    expect(dropOcctKernel).toHaveBeenCalledTimes(1);
  });

  it("still swallows non-fatal releaseSince errors and keeps the export error", async () => {
    kernel.releaseSince.mockImplementationOnce(() => {
      throw new Error("stale handle");
    });

    await expect(exportShapesToStep([])).rejects.toBeInstanceOf(StepExportEmptyError);
    expect(dropOcctKernel).not.toHaveBeenCalled();
  });
});
