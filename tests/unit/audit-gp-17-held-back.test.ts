import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { drawingDimensionPrimitives, toViewFrame } from "@/lib/drawingDimensions";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const shape = (kind: string, patch: Record<string, unknown> = {}) => ({
  id: "s",
  name: kind,
  kind,
  color: "#888888",
  x: 0,
  z: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 10,
  rotation: 0,
  ...patch,
}) as unknown as WorkplaneShape;

const saveWithRawPatch = async (kind: string, patch: Record<string, unknown>) => {
  const shapes = [shape(kind)];
  const archive = await exportLylProject({
    projectId: "p",
    projectName: "Audit GP-15",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history: [editorHistoryEntry(shapes, [])],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  const files = unzipSync(archive);
  const doc = JSON.parse(strFromU8(files["project.json"]));
  Object.assign(doc.states[0].nodes[0].definition, patch);
  files["project.json"] = strToU8(JSON.stringify(doc));
  return zipSync(files, { level: 0 });
};

const opens = async (kind: string, patch: Record<string, unknown>) =>
  importLylProject(await saveWithRawPatch(kind, patch));

describe("held back from the whole-project check, part 19", () => {
  it("opens a Skadis board stored with no open edges, or with the edges in spaces or capitals", async () => {
    await expect(opens("skadis", { skadisOpenEdges: "" })).resolves.toBeTruthy();
    await expect(opens("skadis", { skadisOpenEdges: "Left, top" })).resolves.toBeTruthy();
    await expect(opens("skadis", { skadisOpenEdges: "left right" })).resolves.toBeTruthy();
    await expect(opens("skadis", { skadisOpenEdges: "left,middle" })).rejects.toThrow("skadisOpenEdges");
  });

  it("refuses a rectangle as a straight tube's or ring's opening, as on the bent tube", async () => {
    await expect(opens("tube", { bentTubeInnerProfile: "hexagon" })).resolves.toBeTruthy();
    await expect(opens("tube", { bentTubeInnerProfile: "none" })).resolves.toBeTruthy();
    await expect(opens("tube", { bentTubeInnerProfile: "rectangle" })).rejects.toThrow("bentTubeInnerProfile");
    await expect(opens("ring", { bentTubeInnerProfile: "rectangle" })).rejects.toThrow("bentTubeInnerProfile");
  });

  it("puts a diameter's arrow on the rim when its leader point is the middle", () => {
    const projection = { width: 40, height: 40 };
    const out = drawingDimensionPrimitives(projection, { id: "d", view: "F", kind: "diameter", a: [0, 0], b: [0, 0], at: 10, value: 10 });
    const middle = toViewFrame(projection, [0, 0]);
    const lines = out.filter((primitive) => primitive.kind === "line") as Array<{ a: [number, number]; b: [number, number] }>;
    expect(lines.length).toBeGreaterThan(0);
    // The leader starts on the rim, 5 mm from the middle, not on the middle.
    expect(Math.hypot(lines[0].a[0] - middle[0], lines[0].a[1] - middle[1])).toBeCloseTo(5, 6);
    for (const line of lines) for (const value of [...line.a, ...line.b]) expect(Number.isFinite(value)).toBe(true);
  });
});
