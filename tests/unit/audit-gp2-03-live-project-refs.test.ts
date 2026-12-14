import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { projectExportFileName } from "@/lib/exportNames";
import { mcpLiveProjectSaveFields } from "@/lib/layerlingMcpProtocol";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { horizontalPlacementWorkplane, placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { normalizeWorkspaceSettings } from "@/lib/workplaneSettings";

const boxAsset = toolbarShapeAssets.find((asset) => asset.kind === "box")!;

describe("audit gp2-03: live project, snap, workplane and workspace refs in MCP handlers", () => {
  it("exports live renamed projectName, snapGrid and placementWorkplane into .lyl instead of stale mount props", async () => {
    const faceWorkplane = placementWorkplaneFromSurface(
      { x: 10, y: 20, z: -5 },
      { x: 0, y: 1, z: 0 },
      { x: 1, y: 0, z: 0 },
      false,
      true,
    );
    const liveRefs = {
      projectInfo: {
        projectId: "proj-live-1",
        projectName: "Renamed Bracket v2",
        projectCreatedAt: 1_700_000_000_000,
      },
      projectModifiedAt: 1_700_000_050_000,
      snapGrid: "0.25 mm" as const,
      placementElevation: 12,
      placementWorkplane: faceWorkplane,
    };

    const saveFields = mcpLiveProjectSaveFields(liveRefs);
    expect(projectExportFileName(saveFields.projectName, "lyl")).toBe("Renamed Bracket v2.lyl");

    const box = makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 });
    const bytes = await exportLylProject({
      projectId: liveRefs.projectInfo.projectId,
      ...saveFields,
      shapes: [box],
      notes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      attachments: [],
      workspace: normalizeWorkspaceSettings(undefined),
    });

    const reopened = await importLylProject(bytes);
    expect(reopened.projectName).toBe("Renamed Bracket v2");
    expect(reopened.createdAt).toBe(1_700_000_000_000);
    expect(reopened.snapGrid).toBe("0.25 mm");
    expect(reopened.placementElevation).toBe(12);
    expect(reopened.placementWorkplane.origin).toEqual(faceWorkplane.origin);
  });

  it("prefers History view placement state when saving while History view is open", () => {
    const baseWorkplane = horizontalPlacementWorkplane();
    const historyWorkplane = placementWorkplaneFromSurface(
      { x: 0, y: 40, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 1, y: 0, z: 0 },
    );
    const fields = mcpLiveProjectSaveFields(
      {
        projectInfo: { projectId: "p1", projectName: "History Save", projectCreatedAt: 100 },
        projectModifiedAt: 200,
        snapGrid: "2.0 mm",
        placementElevation: 0,
        placementWorkplane: baseWorkplane,
      },
      {
        placementElevation: 40,
        placementWorkplane: historyWorkplane,
      },
    );

    expect(fields.placementElevation).toBe(40);
    expect(fields.placementWorkplane).toEqual(historyWorkplane);
    expect(fields.sketchPlacementWorkplane).toEqual(historyWorkplane);
  });

  it("reads only live refs inside executeMcpCommand rather than un-tracked closure state", () => {
    const source = readFileSync(
      resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
      "utf8",
    );
    const start = source.indexOf("const executeMcpCommand = useCallback(");
    const end = source.indexOf("  }, [", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);

    for (const staleVar of [
      "projectName",
      "projectCreatedAt",
      "projectModifiedAt",
      "snapGrid",
      "placementWorkplane",
      "placementElevation",
      "workspaceSettings",
      "sketchActive",
    ]) {
      const bareReads = [...body.matchAll(new RegExp(`(?<![.\\w])${staleVar}\\b(?!\\s*:)`, "g"))].map((m) => m[0]);
      expect(bareReads, `bare ${staleVar} read inside executeMcpCommand`).toEqual([]);
    }
  });
});
