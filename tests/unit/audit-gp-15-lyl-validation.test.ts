import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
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

describe("audit-gp-15 lylProject validateShapeDefinition", () => {
  it("refuses non-object imagePlate values instead of letting them pass", async () => {
    await expect(opens("box", { imagePlate: null })).rejects.toThrow("imagePlate must be an object");
    await expect(opens("box", { imagePlate: "broken" })).rejects.toThrow("imagePlate must be an object");
    await expect(opens("box", { imagePlate: 42 })).rejects.toThrow("imagePlate must be an object");
    await expect(opens("box", { imagePlate: [] })).rejects.toThrow("imagePlate must be an object");
  });

  it("refuses non-string pipeClampScrewSize values such as ['M4']", async () => {
    await expect(opens("pipeClamp", { pipeClampScrewSize: "M4" })).resolves.toBeTruthy();
    await expect(opens("pipeClamp", { pipeClampScrewSize: ["M4"] })).rejects.toThrow("pipeClampScrewSize");
  });

  it("refuses non-finite y, rotationX, rotationZ when present", async () => {
    await expect(opens("box", { y: 5, rotationX: 0.5, rotationZ: -0.5 })).resolves.toBeTruthy();
    await expect(opens("box", { y: "bad" })).rejects.toThrow(".y must be a finite number");
    await expect(opens("box", { rotationX: "bad" })).rejects.toThrow(".rotationX must be a finite number");
    await expect(opens("box", { rotationZ: "bad" })).rejects.toThrow(".rotationZ must be a finite number");
  });
});
