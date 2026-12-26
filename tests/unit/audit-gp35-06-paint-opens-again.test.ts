import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { withPaintSince } from "@/components/workplane/groupColorsAsPaint";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { PAINT_MAX_STROKES, type PaintStroke } from "@/lib/paint";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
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

describe("paint of a design that was drawn and saved", () => {
  it("a part an assistant coloured by name before 1.213.0 leaves paint under that name: it is the colour it was drawn in", async () => {
    const painted = withFaceColors(body(), ["red", "red", "Crimson", "Crimson", "rgb(0, 128, 255)", "nonsense", ...new Array(6).fill("#123456")]);
    expect(painted.paint).toHaveLength(4);
    const { shapes: [opened] } = await importLylProject(await save([[painted]]));
    expect(opened.paint!.map((stroke) => stroke.color)).toEqual(["#ff0000", "#dc143c", "#0080ff", "#ffffff"]);
    expect(opened.paint!.map((stroke) => stroke.faces)).toEqual(painted.paint!.map((stroke) => stroke.faces));
  });

  it("a file that already has such a name in it opens too, and one with a stroke that is none is still refused", async () => {
    const painted = withFaceColors(body(), new Array(12).fill("#00ff00"));
    const files = unzipSync(await save([[painted]]));
    const rewritten = (from: string, to: string) => zipSync({ ...files, "project.json": strToU8(strFromU8(files["project.json"]).replaceAll(from, to)) });
    const { shapes: [opened] } = await importLylProject(rewritten('"color":"#00ff00"', '"color":"lime"'));
    expect(opened.paint).toEqual(painted.paint);
    await expect(importLylProject(rewritten('"color":"#00ff00"', '"color":7'))).rejects.toThrow("paint strokes");
    await expect(importLylProject(rewritten('"faceCount":12', '"faceCount":0'))).rejects.toThrow("paint strokes");
  });

  it("a body painted by hand to the last stroke keeps all of them when a step gives it the colours of its parts as well", async () => {
    const circle = (at: number): PaintStroke => ({ mode: "circle", color: "#00ff00", size: [20, 10, 20], point: [(at % 19) - 9, 10, Math.floor(at / 19) % 19 - 9], normal: [0, 1, 0], diameter: 1 });
    const stale = withFaceColors(body(), ["#ff0000", ...new Array(11).fill("#123456")]);
    const hands = Array.from({ length: PAINT_MAX_STROKES - 1 }, (_, at) => circle(at));
    const made = withFaceColors(body(), ["#ff0000", "#0000ff", "#ffff00", ...new Array(9).fill("#123456")]);
    const both = withPaintSince({ ...stale, paint: [...stale.paint!, ...hands] }, made);
    expect(both.paint!.length).toBeGreaterThan(PAINT_MAX_STROKES);
    const { shapes: [opened] } = await importLylProject(await save([[both]]));
    expect(opened.paint).toEqual(both.paint);
  });
});
