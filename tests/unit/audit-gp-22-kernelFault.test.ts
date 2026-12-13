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

describe("stepExport releaseSince propagates fatal WASM memory faults", () => {
  beforeEach(() => {
    kernel.checkpoint.mockClear();
    kernel.releaseSince.mockReset();
    kernel.current = true;
    dropOcctKernel.mockClear();
  });

  it("drops the kernel and rethrows a WASM memory fault from releaseSince", async () => {
    kernel.releaseSince.mockImplementationOnce(() => {
      throw new WebAssembly.RuntimeError("memory access out of bounds");
    });

    await expect(exportShapesToStep([])).rejects.toThrow("memory access out of bounds");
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
