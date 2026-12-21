import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { normalizeSkadisBoardPattern } from "@/lib/skadisBoardPattern";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp23-03: MCP update_object treats imported solid skadisBoardPattern as solid", () => {
  it("drops skadisPatternRib when target is a solid board even if loaded from .lyl with explicit 'solid'", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const solidExplicit = {
      ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
      id: "solid-board",
      elevation: 0,
      skadisBoardPattern: "solid",
    } as unknown as WorkplaneShape;
    const project = {
      projectId: "p-solid",
      projectName: "Solid board",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      history: [editorHistoryEntry([solidExplicit], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    };
    const opened = await importLylProject(await exportLylProject({ ...project, shapes: [solidExplicit] }));
    expect(normalizeSkadisBoardPattern(opened.shapes[0].skadisBoardPattern)).toBe("solid");

    const source = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const anchor = 'if (target.kind === "skadis" && params.skadisBoardPattern !== undefined)';
    const start = source.indexOf(anchor);
    expect(start).toBeGreaterThan(-1);
    const window = source.slice(start, start + 700);
    // Must check normalized pattern === "solid" (not !target.skadisBoardPattern, which is false for "solid").
    expect(window).toContain('normalizeSkadisBoardPattern(target.skadisBoardPattern) === "solid"');
    expect(window).toContain("delete patch.skadisPatternRib;");
  });
});
