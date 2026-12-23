import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { groupLinksOf } from "@/lib/groupMarks";
import { buildDesignFromSelection } from "@/lib/newDesignFromSelection";
import { SHELL_INSERT_RULE } from "@/lib/shellInsert";
import { shellInsertForShapes, shellInsertLaid, shellInsertRule } from "@/lib/shellInsertShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An insert keeps the rule it was made by (shellInsert.ts SHELL_INSERT_RULE): one of a design saved with 1.212.0 or
 * before has none and is made again as it was, a new one has today's and keeps it whatever is done with it.
 */

const box = (id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 50, height: 30, rotation: 0, ...extra,
} as WorkplaneShape);

const NEW = { body: "box-1", rule: SHELL_INSERT_RULE };
const pair = (link: WorkplaneShape["insertFor"]) => [box("box-1"), box("insert-1", { insertFor: link })];

describe("the rule an insert was made by", () => {
  it("is today's for a new insert, and the old one's for one made again", () => {
    expect(shellInsertRule(undefined)).toBe(SHELL_INSERT_RULE);
    expect(shellInsertRule(box("insert-1", { insertFor: NEW }))).toBe(SHELL_INSERT_RULE);
    expect(shellInsertRule(box("insert-1", { insertFor: { body: "box-1" } }))).toBeUndefined();
  });

  it("stays through the file, a copy, an opened group and a new design", async () => {
    for (const link of [NEW, { body: "box-1" }]) {
      const shapes = pair(link);
      const restored = await importLylProject(await exportLylProject({
        projectId: "p", projectName: "Box", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_000_000, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
        workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1, placementElevation: 0,
      } as unknown as Parameters<typeof exportLylProject>[0]));
      expect(restored.shapes[1].insertFor).toEqual(link);
      const [copy, insert] = cloneWorkplaneShapesWithFreshIds(shapes, "copy");
      expect(insert!.insertFor).toEqual({ ...link, body: copy!.id });
      expect(groupLinksOf(shapes[1], 1).insertFor).toEqual(link);
      expect(canonicalizeShape({ ...shapes[1], width: 70 }).insertFor).toEqual(link);
      const design = buildDesignFromSelection({ shapes, selectedIds: shapes.map(({ id }) => id), assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: 1 as never });
      expect(design!.shapes.find((shape) => shape.insertFor)!.insertFor!.rule).toBe("rule" in link ? link.rule : undefined);
    }
    expect(workplaneShapesEqual(pair(NEW)[1], pair({ body: "box-1" })[1])).toBe(false);
    expect(workplaneShapesEqual(pair(NEW)[1], pair({ ...NEW })[1])).toBe(true);
  });

  it("is written into the insert the kernel makes, and laid in with it", async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await getManifoldRuntime();
    const solid = runtime.Manifold.cube([60, 30, 50], true).translate([0, 15, 0]).subtract(runtime.Manifold.cube([56, 30, 46], true).translate([0, 17.0004, 0]));
    const mesh = solid.getMesh();
    const positions = Array.from(mesh.triVerts).flatMap((corner) => Array.from(mesh.vertProperties.slice(corner * mesh.numProp, corner * mesh.numProp + 3)));
    const hollow = splitShapeFromWorldPositions(box("box-1"), positions, "box-1", "Box")!;
    for (const rule of [SHELL_INSERT_RULE, undefined]) {
      const made = await shellInsertForShapes(hollow, hollow, { name: "Tray", plain: true, rule });
      if ("error" in made) throw new Error(made.error);
      const laid = shellInsertLaid(made.insert, { minX: -30, maxX: 30, minY: 0, maxZ: 25 });
      expect(laid.insertFor).toEqual(rule === undefined ? { body: "box-1" } : { body: "box-1", rule });
    }
  });

  it("is the one the editor makes an insert again by, also after a lid took the box into its group", () => {
    const source = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");
    const start = source.indexOf("const withInsertRemade = useCallback(");
    const call = source.indexOf("await shellInsertForShapes(", start);
    expect(source.slice(call, source.indexOf("})", call))).toContain("rule: shellInsertRule(olds[0])");
    // Nowhere else is the link written anew without what it kept.
    expect(source.match(/insertFor: \{(?! \.\.\.shape\.insertFor,)[^}]*\}/g)).toBeNull();
  });
});
