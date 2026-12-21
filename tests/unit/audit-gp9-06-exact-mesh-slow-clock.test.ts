import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { EXACT_MESH_TIME_MESSAGE, exactMeshFreeformShare, exactSolidFromMesh } from "@/lib/cadMeshExact";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

function spherePositions(): { positions: Float64Array; indices: Uint32Array } {
  const shape: WorkplaneShape = {
    id: "sph-1",
    name: "Sphere",
    kind: "sphere",
    color: "#0098c7",
    x: 0,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    sides: 32,
  };
  const mesh = meshForShape(shape);
  const positions = new Float64Array(mesh.vertices.length * 3);
  mesh.vertices.forEach((v, i) => positions.set(v, i * 3));
  const indices = new Uint32Array(mesh.faces.length * 3);
  mesh.faces.forEach((f, i) => indices.set(f, i * 3));
  return { positions, indices };
}

describe("audit gp9-06: exactSolidFromMesh under slow/stretched clock", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports timeout (not free-form) when segmentMesh stops early on its sub-budget under a stretched clock", () => {
    const { positions, indices } = spherePositions();
    // Simulate a slow machine where Date.now() advances in jumps on each overdue() check:
    // budgetMs = 1000 -> search = 750 -> first tryAt(base, 0.5) gets 375 ms,
    // second tryAt(base*4, 0.25) gets 187.5 ms, third tryAt(base*16, 0.5) gets remaining ~187.5 ms.
    // Even if total elapsed stays just below 750 ms (e.g. 720 ms), each segmentMesh call hit its
    // own overdue() cutoff and abandoned curved-face fitting, leaving the cylinder as facets.
    // Simulate a slow machine where pass 1 (budget 375 ms) and pass 2 (budget 187.5 ms) both
    // hit segmentMesh's overdue() cutoff and stop early, while pass 3 completes inside the
    // remaining ~180 ms (total elapsed 660 ms < 750 ms = 0.75 * budgetMs). Because pass 2
    // timed out (100% facets) and pass 3 succeeded (0% facets), stability fails and
    // bestSegmentation returns pass 1 (which timed out!), yet Date.now() - startedAt < 750 ms.
    let pass = 0;
    let callsInPass = 0;
    let now = 10_000;
    vi.spyOn(Date, "now").mockImplementation(() => {
      callsInPass += 1;
      // Pass 0 (first tryAt): after rebuild+left+segmentMesh startedAt (3 calls), advance past 375 ms
      if (pass === 0 && callsInPass >= 4) now = 10_380;
      // Pass 1 (near tryAt): after bestSegmentation left() + tryAt left() + segmentMesh startedAt (3 calls), advance past 187.5 ms
      if (pass === 1 && callsInPass >= 4) now = 10_570;
      // Pass 2 (far tryAt): completes within remaining budget at 10_660 (< 10_750)
      if (pass === 2 && callsInPass >= 3) now = 10_660;
      return now;
    });

    const stubCad = {
      checkpoint: () => 0,
      releaseSince: () => {},
    } as unknown as OcctKernel;

    let caught: Error | null = null;
    try {
      exactSolidFromMesh(stubCad, positions, indices, {
        budgetMs: 1000,
        refuseFreeform: true,
        debug: (msg) => {
          if (msg.startsWith("tolerance ")) {
            pass += 1;
            callsInPass = 0;
          }
        },
      });
    } catch (error) {
      caught = error instanceof Error ? error : new Error(String(error));
    }

    expect(caught).not.toBeNull();
    expect(exactMeshFreeformShare(caught!.message)).toBeNull();
    expect(caught!.message).toContain(EXACT_MESH_TIME_MESSAGE);
  });
});
