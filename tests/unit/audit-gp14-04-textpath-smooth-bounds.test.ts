import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { normalizeTextPath, smoothTextPath, textPathFromParams } from "@/lib/textPath";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp14-04: smoothTextPath handle bounds", () => {
  it("keeps smoothed handles within MAX_TEXT_PATH_COORDINATE so .lyl reload succeeds", async () => {
    for (const points of [
      [[0, 0], [999_999, 0], [999_999, 999_999]],
      [[0, 0], [-999_999, 0], [-999_999, -999_999]],
    ]) {
      const path = textPathFromParams({ points });
      expect(normalizeTextPath(path)).toEqual(path);
      const shape: WorkplaneShape = {
        id: "t-bounds",
        name: "Text",
        kind: "text",
        color: "#ff0000",
        x: 0,
        z: 0,
        elevation: 0,
        rotation: 0,
        width: 40,
        depth: 12,
        height: 3,
        size: 40,
        text: "AB",
        font: "Sans",
        textCurved: true,
        textArcTight: true,
        textSize: 6,
        textPath: path,
      };
      const file = await exportLylProject({
        projectId: "p",
        projectName: "Bounds",
        createdAt: 1,
        modifiedAt: 2,
        shapes: [shape],
        history: [editorHistoryEntry([shape], [])],
        historyIndex: 0,
        assets: [],
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        snapGrid: DEFAULT_SNAP_GRID,
        placementElevation: 0,
      });
      const restored = await importLylProject(file);
      expect(restored.shapes[0].textPath).toEqual(path);
    }
  });

  it("leaves normal open and closed curves unchanged", () => {
    const open = smoothTextPath({ points: [{ x: 0, z: 0 }, { x: 20, z: -10 }, { x: 40, z: 0 }] });
    const reach = Math.hypot(20, 10) / 3 / 40;
    expect(open.points[1].in).toEqual({ x: 20 + 40 * -reach, z: -10 });
    expect(open.points[1].out).toEqual({ x: 20 + 40 * reach, z: -10 });
  });
});
