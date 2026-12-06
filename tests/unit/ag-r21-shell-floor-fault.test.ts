import { describe, expect, it, vi } from "vitest";

// A thinner floor than the wall hollows the body once more with the floor's thickness; when that failed, every error became
// "the floor could not be made", a fault in the kernel's memory too, so the worker kept a kernel it should have replaced
// (Antigravity round 21).
const shellSolid = vi.fn();
vi.mock("@/lib/cadShell", () => ({ shellSolid: (...args: unknown[]) => shellSolid(...args) }));

const { shellFloorSolid } = await import("@/lib/cadShellFloor");
const { FLOOR_FAILED_MESSAGE } = await import("@/lib/shellFloor");

const kernel = {
  getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 10 }),
  release: () => undefined,
} as never;

describe("own floor thinner than the wall", () => {
  it("lets a memory fault through to the worker", () => {
    shellSolid.mockImplementation(() => {
      throw new Error("makeThickSolid: memory access out of bounds");
    });
    expect(() => shellFloorSolid(kernel, 1 as never, 2 as never, 2, 1, "top")).toThrow(/memory access out of bounds/);
  });

  it("still says the floor failed for any other error", () => {
    shellSolid.mockImplementation(() => {
      throw new Error("BRepOffsetAPI_MakeThickSolid failed");
    });
    expect(() => shellFloorSolid(kernel, 1 as never, 2 as never, 2, 1, "top")).toThrow(FLOOR_FAILED_MESSAGE);
  });
});
