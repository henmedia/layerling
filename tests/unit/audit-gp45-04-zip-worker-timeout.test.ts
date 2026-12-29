import { afterEach, describe, expect, it, vi } from "vitest";
import { AsyncZipDeflate, Zip } from "fflate";
import { boundedProjectZip, forgetDeflatedProjectEntries, PROJECT_ZIP_WORKER_GRACE_MS, PROJECT_ZIP_WORKER_TIMEOUT_MS } from "@/lib/boundedProjectZip";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const state = vi.hoisted(() => ({ hangInflate: false, inflateTerminated: 0 }));

vi.mock("fflate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("fflate")>();
  class HookedAsyncInflate extends actual.AsyncInflate {
    constructor(cb?: Parameters<typeof actual.AsyncInflate.prototype.ondata>[0] extends never ? never : ConstructorParameters<typeof actual.AsyncInflate>[0]) {
      super(cb as ConstructorParameters<typeof actual.AsyncInflate>[0]);
      if (state.hangInflate) {
        const origTerminate = this.terminate;
        this.terminate = () => {
          state.inflateTerminated += 1;
          origTerminate?.call(this);
        };
        this.push = () => {
          // Simulate a browser worker killed silently without firing ondata.
        };
      }
    }
  }
  return { ...actual, AsyncInflate: HookedAsyncInflate };
});

afterEach(() => {
  state.hangInflate = false;
  state.inflateTerminated = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
  forgetDeflatedProjectEntries();
  forgetProjectPackingCaches();
});

function largeMeshShape(): WorkplaneShape {
  // 10,000 triangles -> 720 KB derived mesh (> 512 KB, hits AsyncInflate on open and AsyncZipDeflate on save)
  const positions = new Array<number>(90_000);
  for (let i = 0; i < positions.length; i += 3) {
    const k = (i / 3) % 100;
    positions[i] = k;
    positions[i + 1] = (k * 3) % 50;
    positions[i + 2] = (k * 7) % 40;
  }
  return {
    id: "big-mesh",
    name: "Big Mesh",
    kind: "mesh",
    color: "#12a4cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 100,
    width: 100,
    depth: 40,
    height: 50,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      baseWidth: 100,
      baseDepth: 40,
      baseHeight: 50,
      triangleCount: 10_000,
      sourceFormat: "json",
    },
  };
}

describe("Audit gp45-04: hung fflate compression/decompression workers do not wedge save or open", () => {
  it("times out a silent AsyncZipDeflate worker, terminates it, and rejects cleanly", async () => {
    vi.useFakeTimers();
    const terminateZip = vi.spyOn(Zip.prototype, "terminate");
    let workerTerminated = false;
    vi.spyOn(AsyncZipDeflate.prototype, "push").mockImplementation(function (this: AsyncZipDeflate) {
      const orig = this.terminate;
      this.terminate = () => {
        workerTerminated = true;
        orig.call(this);
      };
      // Simulate a browser worker killed silently without firing ondata.
    });

    const payload = new Uint8Array(200_000);
    const pending = expect(boundedProjectZip({ "meshes/big.bin": payload }, 1)).rejects.toThrow("Compressing the design timed out");

    await vi.advanceTimersByTimeAsync(PROJECT_ZIP_WORKER_TIMEOUT_MS + PROJECT_ZIP_WORKER_GRACE_MS + 2_000);
    await pending;
    expect(workerTerminated).toBe(true);
    expect(terminateZip).toHaveBeenCalled();
  });

  it("falls back to bounded synchronous inflation when an AsyncInflate worker never answers", async () => {
    const shape = largeMeshShape();
    const bytes = await exportLylProject({
      projectId: "p-hung-inflate",
      projectName: "Large Design",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    forgetProjectPackingCaches();

    vi.useFakeTimers();
    state.hangInflate = true;

    const opening = importLylProject(bytes);
    await vi.advanceTimersByTimeAsync(65_000);
    const restored = await opening;

    expect(state.inflateTerminated).toBeGreaterThanOrEqual(1);
    expect(restored.shapes).toHaveLength(1);
    expect(restored.shapes[0].importedMesh?.positions).toEqual(shape.importedMesh?.positions);
  });
});
