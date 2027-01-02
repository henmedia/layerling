import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { splitShapesByPlaneInColors } from "@/components/workplane/groupColorsAsPaint";
import { callOffPartColorJob, type PartColorJob } from "@/components/workplane/partColorJobs";
import { partColorsOffThread } from "@/components/workplane/viewportShapeObjects";
import { meshForShape } from "@/lib/editorMeshCore";
import { manifoldRevision, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { modelSplitPlane } from "@/lib/modelSplit";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(() => {
  rememberManifoldRuntime({} as never);
});

const LIMIT = vi.hoisted(() => 10);
const held = vi.hoisted(() => ({ jobs: [] as Array<PartColorJob & { finish: () => void }> }));

vi.mock("@/components/workplane/partColorJobs", async (original) => ({
  ...(await original<typeof import("@/components/workplane/partColorJobs")>()),
  callOffPartColorJob: vi.fn(() => true),
  partColorJobOf: (mesh: object, key: unknown) => held.jobs.find((job) => job.mesh === mesh && job.key === key) ?? null,
}));

vi.mock("@/components/workplane/viewportShapeObjects", async (original) => {
  const module = await original<typeof import("@/components/workplane/viewportShapeObjects")>();
  return {
    ...module,
    PART_COLOR_TRIANGLE_LIMIT: LIMIT,
    partColorsOffThread: vi.fn(async (mesh: Parameters<typeof module.partColorsOffThread>[0], parts: WorkplaneShape[], keepLarge?: () => void) => {
      if (!keepLarge) return;
      let finish = () => {};
      const job: PartColorJob & { finish: () => void } = {
        mesh,
        key: `${module.partsResourceKey(parts)}:${manifoldRevision()}`,
        waiting: 1,
        done: new Promise<void>((resolve) => { finish = resolve; }),
        finish: () => finish(),
      };
      held.jobs.push(job);
      await job.done;
    }),
  };
});

function largeColoredGroup(): WorkplaneShape {
  const positions: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const [x, X, z, Z] = [i * 10 - 20, (i + 1) * 10 - 20, j * 10 - 20, (j + 1) * 10 - 20];
      positions.push(x, 5, z, x, 5, Z, X, 5, Z, x, 5, z, X, 5, Z, X, 5, z);
    }
  }
  const partA = {
    id: "ga", name: "ga", kind: "box", color: "#ff0000", x: -10, z: 0, elevation: 0, size: 20, width: 20, depth: 40, height: 5, rotation: 0, locked: false, hidden: false,
    paint: [{ mode: "fill", color: "#00ff00", size: [20, 5, 40], point: [0, 5, 0], normal: [0, 1, 0], angle: 20 }],
  } as WorkplaneShape;
  const partB = {
    id: "gb", name: "gb", kind: "box", color: "#0000ff", x: 10, z: 0, elevation: 0, size: 20, width: 20, depth: 40, height: 5, rotation: 0, locked: false, hidden: false,
  } as WorkplaneShape;
  return {
    id: "g", name: "g", kind: "mesh", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 5, rotation: 0, locked: false, hidden: false, multicolor: true,
    groupedShapes: [partA, partB], groupedBaseWidth: 40, groupedBaseDepth: 40, groupedBaseHeight: 5,
    importedMesh: { positions, baseWidth: 40, baseDepth: 40, baseHeight: 5, triangleCount: positions.length / 9, sourceFormat: "json" },
  };
}

describe("Audit gp57-23: AbortSignal forwarded to readyForGroupColors during splits", () => {
  it("cancels an in-flight large part-color job when splitShapesByPlaneInColors is aborted", async () => {
    vi.mocked(partColorsOffThread).mockClear();
    vi.mocked(callOffPartColorJob).mockClear();
    held.jobs.length = 0;

    const shape = largeColoredGroup();
    const plane = modelSplitPlane(meshForShape(shape).vertices, "z", 1)!;

    // Pre-aborted signal must not even start partColorsOffThread and returns stale.
    const preAborted = await splitShapesByPlaneInColors([shape], plane, () => true, AbortSignal.abort());
    expect(preAborted.status).toBe("stale");
    expect(partColorsOffThread).not.toHaveBeenCalled();

    // Aborting while waiting for large group colours calls off the worker job.
    const abort = new AbortController();
    const running = splitShapesByPlaneInColors([shape], plane, () => true, abort.signal);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(held.jobs.length).toBe(1);
    abort.abort();
    expect(callOffPartColorJob).toHaveBeenCalledWith(held.jobs[0].mesh, held.jobs[0].key);
    held.jobs[0].finish();
    const outcome = await running;
    expect(outcome.status).toBe("stale");
  });

  it("forwards the split AbortSignal in LayerlingEditor split-by-colors paths", () => {
    const editor = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("await readyForGroupColors(splitTargetShapes, { signal: splitAbort.signal });");
    expect(editor).toContain("await readyForGroupColors(targets, { signal: geometryAbortRef.current?.signal });");
  });
});
