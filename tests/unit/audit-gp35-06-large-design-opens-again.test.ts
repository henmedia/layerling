import { afterEach, describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { saveWithLessHistoryIfNeeded } from "@/lib/historyTrim";
import { exportLylProject, importLylProject, LYL_LIMITS } from "@/lib/lylProject";
import { localizedThrownError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What is saved has to open again: a design the editor drew and stored, but whose file the reader refused, was lost at the
 * next reload (check 35, package 06).
 */

const [a, b, c, d, e, f, g, h] = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [-10, 10, -10], [10, 10, -10], [10, 10, 10], [-10, 10, 10]];
const cube = [a, b, c, a, c, d, e, g, f, e, h, g, a, f, b, a, e, f, d, c, g, d, g, h, a, d, h, a, h, e, b, f, g, b, g, c].flat();
const body = (patch: Partial<WorkplaneShape> = {}) => ({
  id: "body", name: "Body", kind: "mesh", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
  importedMesh: { positions: [...cube], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 12, sourceFormat: "json" }, ...patch,
}) as WorkplaneShape;

function save(states: WorkplaneShape[][], index = states.length - 1) {
  return exportLylProject({
    projectId: "design-1", projectName: "Opens again", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[index], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: index,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

describe("a design larger than its file may be", () => {
  const limits = LYL_LIMITS as { expandedBytes: number; archiveBytes: number };
  const { expandedBytes, archiveBytes } = limits;
  afterEach(() => Object.assign(limits, { expandedBytes, archiveBytes }));
  /** Each state with a mesh of its own, as every turn of a body bakes one. */
  const states = Array.from({ length: 8 }, (_, step) => [body({ importedMesh: { ...body().importedMesh!, positions: Array.from({ length: 9_000 }, (_, at) => Math.sin(at * 7.31 + step)), triangleCount: 1_000 } })]);
  const stored = async () => {
    let bytes: Uint8Array | null = null;
    const result = await saveWithLessHistoryIfNeeded(states, states.length - 1, (history, index) => save(history, index), async (packed) => { bytes = packed; });
    return { result, bytes: bytes! };
  };

  it.each([["unpacked", { expandedBytes: 300_000 }], ["packed", { archiveBytes: 250_000 }]])("is stored with the newest steps that open again, not as a file the reader refuses (%s)", async (_, smaller) => {
    Object.assign(limits, smaller);
    const { result, bytes } = await stored();
    const opened = await importLylProject(bytes);
    expect(result.historyTrimmed).toEqual({ kept: opened.history.length, total: 8 });
    expect(opened.history.length).toBeGreaterThan(1);
    expect(opened.shapes[0].importedMesh!.positions).toEqual(states[7][0].importedMesh!.positions);
  });

  it("whose current state alone is too large is not said to be saved", async () => {
    Object.assign(limits, { expandedBytes: 60_000 });
    const failure = await stored().then(() => null, (error: unknown) => error);
    expect(localizedThrownError(failure)).toMatch(/too big to save/);
  });
});
