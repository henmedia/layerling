import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { pulleyMeasures } from "@/lib/pulleyGeometry";
import { shaftBore } from "@/lib/shaftBore";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A groove or a centre hole this version does not know, from a design of a newer one: it opens like the neighbouring
 * fields (bearing, hinge style, bell end), is built as the default, and the editor is told that the design is newer.
 */

const pulley = (fields: Record<string, unknown> = {}) => ({
  id: "p", name: "Pulley", kind: "pulley", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 15, rotation: 0, teeth: 20, centerHoleSize: 5, ...fields,
}) as unknown as WorkplaneShape;

async function opened(shape: WorkplaneShape, version?: string) {
  const files = unzipSync(await exportLylProject({
    projectName: "Newer", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0, assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  }));
  const document = JSON.parse(strFromU8(files["project.json"])) as { createdWithVersion: string };
  if (version) document.createdWithVersion = version;
  return importLylProject(zipSync({ ...files, "project.json": strToU8(JSON.stringify(document)) }));
}

describe("audit gp55-27: a groove or centre hole this version does not know", () => {
  it("opens, is built as the default, keeps its word and is told as newer", async () => {
    const newer = await opened(pulley({ pulleyGroove: "htd14", boreForm: "hex" }), "99.0.0");
    expect(newer.savedWithNewerVersion).toBe("99.0.0");
    expect(newer.shapes[0]).toMatchObject({ pulleyGroove: "htd14", boreForm: "hex" });
    expect(pulleyMeasures(newer.shapes[0])).toEqual(pulleyMeasures(pulley()));
    expect(shaftBore(5, newer.shapes[0])).toEqual(shaftBore(5, pulley()));
  });

  it("counts as a round hole where an assistant sets what a round hole has not", () => {
    for (const boreForm of [undefined, "hex"]) {
      expect(idleSettingNote("update_object", { boreFlat: 4 }, { object: { id: "p" } }, [pulley({ boreForm })])).toMatch(/^boreFlat had no effect/);
    }
  });
});
