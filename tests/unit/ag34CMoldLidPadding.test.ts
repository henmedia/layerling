import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 34, 16: Make lid and Mold cut the selected holes padded, as a grouped cut does, so a hole flush with
 * the top leaves no skin a few thousandths of a millimetre thin over the opening.
 */

vi.mock("@/lib/editorBooleans", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/editorBooleans") & { paddedCutterShape?: (shape: WorkplaneShape) => WorkplaneShape }>();
  // The editor's own padding once it is exported; until then the same thousandth at both ends.
  const padded = original.paddedCutterShape ?? ((shape: WorkplaneShape) => ({ ...shape, height: shape.height + 0.002, elevation: (shape.elevation ?? 0) - 0.001 }));
  return { ...original, paddedCutterShape: padded };
});

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

const { analyseMoldForShapes } = await import("@/lib/moldTool");

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: "s", name: "S", kind: "cylinder", color: "#d97813", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 30.1, rotation: 0, ...overrides } as WorkplaneShape;
}

describe("a hole flush with the top (round 34, 16)", () => {
  it("leaves the master open, so the mold parts along its opening", async () => {
    const body = shape({ id: "body", kind: "box", width: 20, depth: 20, height: 30.1 });
    // Its top at 3.3 + 26.8 = 30.1, the body's: in single precision a hair below it. Unpadded, a skin closed the cavity
    // in, the master was a closed box with a hollow inside, and the best direction parted it with a third undercut.
    const hole = shape({ id: "hole", kind: "roundedBox", hole: true, width: 14, depth: 14, size: 14, height: 26.8, elevation: 3.3 });
    const result = await analyseMoldForShapes([body, hole], {} as never);
    expect("error" in result).toBe(false);
    const rating = (result as { analysis: { rating: { axis: string; partingFound: boolean; undercutMm2: number } } }).analysis.rating;
    expect(rating.partingFound).toBe(true);
    expect(rating.undercutMm2).toBe(0);
  }, 60_000);
});
