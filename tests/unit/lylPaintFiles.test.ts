import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, inspectLylProjectPackage, LYL_FORMAT_VERSION, LYL_PAINT_FILES_FORMAT_VERSION, LYL_SETTING_PICTURES_FORMAT_VERSION, lylPackageFitsItsDirectory, withLylProjectName, type LylProjectDocumentV1 } from "@/lib/lylProject";
import type { PaintStroke } from "@/lib/paint";
import { PAINT_MAX_STORED_STROKES } from "@/lib/paintFiles";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The paint of a finely painted body in the `.lyl` package (format version 6): in files that every undo state shares,
 * once the paint of all states together is much. A design with less is written as before.
 */

/** A colour on every `every`-th triangle, as an import in colours leaves it. */
const faces = (color: string, count: number, from: number): PaintStroke => ({
  mode: "faces", color, size: [20, 10, 20], faces: Array.from({ length: count }, (_, index) => [index * 4 + from, 1]).flat(), faceCount: count * 4,
}) as PaintStroke;
const circle = (x: number): PaintStroke => ({ mode: "circle", color: "#00ff00", size: [20, 10, 20], point: [x, 5, 0], normal: [0, 1, 0], diameter: 2 }) as PaintStroke;
const box = (id: string, patch: Partial<WorkplaneShape> = {}) => ({ id, name: id, kind: "box", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...patch }) as WorkplaneShape;

const fine = [faces("#ff0000", 20_000, 0), faces("#0000ff", 20_000, 1), circle(1), circle(2)];
/** One state for each entry: the body moves, its paint stays. */
const moved = (paint: PaintStroke[], states: number) => Array.from({ length: states }, (_, step) => [box("a", { x: step, paint }), box("b", { x: 50 })]);

function save(history: WorkplaneShape[][]) {
  return exportLylProject({
    projectId: "design-1", projectName: "Paint", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: history[history.length - 1], history: history.map((state) => editorHistoryEntry(state, [])), historyIndex: history.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}
const documentOf = (bytes: Uint8Array) => JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
const paintIn = (bytes: Uint8Array) => Object.keys(unzipSync(bytes)).filter((path) => path.endsWith(".lylpaint"));
const versionsOf = (bytes: Uint8Array) => [documentOf(bytes).formatVersion, documentOf(bytes).minimumReaderVersion];

function rewrite(bytes: Uint8Array, change: (document: LylProjectDocumentV1, files: Record<string, Uint8Array>) => void) {
  const files = unzipSync(bytes);
  const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  change(document, files);
  files["project.json"] = strToU8(JSON.stringify(document));
  return zipSync(files);
}

describe("the paint of a finely painted body in a .lyl package", () => {
  it("lies in files all undo states share, and comes back the same: paint, fingerprints, history", async () => {
    forgetProjectPackingCaches();
    const history = moved(fine, 20);
    const bytes = await save(history);
    expect(versionsOf(bytes)).toEqual([LYL_PAINT_FILES_FORMAT_VERSION, LYL_PAINT_FILES_FORMAT_VERSION]);
    expect(paintIn(bytes)).toHaveLength(2);
    expect(unzipSync(bytes)["project.json"].byteLength).toBeLessThan(60_000);
    const restored = await importLylProject(bytes);
    expect(restored.history.map((entry) => entry.fingerprint)).toEqual(history.map((state) => editorHistoryEntry(state, []).fingerprint));
    expect(restored.history.map((entry) => entry.shapes[0].paint)).toEqual(history.map(() => fine));
    expect(JSON.stringify(restored.shapes[0].paint)).toBe(JSON.stringify(fine));
    // The states share the strokes, as they did before the design was saved.
    expect(restored.history[3].shapes[0].paint![0]).toBe(restored.history[17].shapes[0].paint![0]);
    // Saved again it is the same package, and with its current state only one that any layerling with paint reads.
    forgetProjectPackingCaches();
    const again = await exportLylProject({ ...restored, projectId: "design-1", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000 } as never);
    expect(documentOf(again).states).toEqual(documentOf(bytes).states);
    expect(versionsOf(await save([history[19]]))).toEqual([LYL_FORMAT_VERSION, LYL_FORMAT_VERSION]);
  }, 30_000);

  it("a design with less paint is written as before, with it in every state", async () => {
    const bytes = await save(moved([faces("#ff0000", 400, 0), circle(1)], 20));
    expect(versionsOf(bytes)).toEqual([LYL_FORMAT_VERSION, LYL_FORMAT_VERSION]);
    expect(paintIn(bytes)).toEqual([]);
    expect(strFromU8(unzipSync(bytes)["project.json"])).not.toContain("strokesAssetId");
  });

  it("a design saved with its paint inline opens as it did, and what is saved after it is the same paint", async () => {
    const history = moved(fine, 20);
    const inline = rewrite(await save(history), (document, files) => {
      document.formatVersion = document.minimumReaderVersion = 2;
      for (const state of document.states) {
        for (const node of state.nodes) {
          const paint = node.definition.paint as Array<{ strokesAssetId?: string }> | undefined;
          if (paint) node.definition.paint = paint.flatMap((stroke) => (stroke.strokesAssetId ? JSON.parse(strFromU8(files[document.assets.find((asset) => asset.id === stroke.strokesAssetId)!.path])) : [stroke]));
        }
      }
      for (const asset of document.assets) delete files[asset.path];
      document.assets = [];
    });
    const restored = await importLylProject(inline);
    expect(restored.history.map((entry) => entry.fingerprint)).toEqual(history.map((state) => editorHistoryEntry(state, []).fingerprint));
    const bytes = await exportLylProject({ ...restored, projectId: "design-1", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000 } as never);
    expect(versionsOf(bytes)[0]).toBe(LYL_PAINT_FILES_FORMAT_VERSION);
    expect((await importLylProject(bytes)).history.map((entry) => entry.fingerprint)).toEqual(restored.history.map((entry) => entry.fingerprint));
  }, 30_000);

  it("strokes painted by hand share files, and one more on top leaves the full ones as they are", async () => {
    const line = (at: number) => ({ mode: "brush", color: "#ff0000", size: [20, 10, 20], diameter: 2, path: Array.from({ length: 40 }, (_, index) => [index / 4 - 5, 5, at / 50]), normals: Array.from({ length: 40 }, () => [0, 1, 0]) }) as unknown as PaintStroke;
    const strokes = Array.from({ length: 300 }, (_, index) => line(index));
    const bytes = await save(Array.from({ length: 20 }, (_, step) => [box("a", { paint: strokes.slice(0, 281 + step) })]));
    expect(versionsOf(bytes)[0]).toBe(LYL_PAINT_FILES_FORMAT_VERSION);
    // 300 strokes and 20 states of them, in some files.
    expect(paintIn(bytes).length).toBeLessThan(15);
    const restored = await importLylProject(bytes);
    expect(restored.history.map((entry) => entry.shapes[0].paint!.length)).toEqual(Array.from({ length: 20 }, (_, step) => 281 + step));
    expect(restored.shapes[0].paint).toEqual(strokes);
  }, 30_000);

  it("reaches the parts of a group, the body before an edge step, and stands beside a height picture", async () => {
    const own = { width: 64, height: 64, data: Buffer.from(new Uint8Array(4096).fill(7)).toString("base64") };
    const part = box("p", { paint: fine });
    const history = Array.from({ length: 12 }, (_, step) => [
      box("g", { x: step, groupedShapes: [part, box("q")] } as never),
      box("e", { surfaceTexture: { pattern: "image", image: "own", imageOwn: own, depth: 0.6 }, edgeTreatmentHistory: [{ id: "s", createdAt: 1, feature: { kind: "fillet", amount: 1, edgeCount: 1 }, before: box("e", { paint: fine }) }] } as never),
    ]);
    const bytes = await save(history);
    expect(versionsOf(bytes)).toEqual([LYL_PAINT_FILES_FORMAT_VERSION, LYL_PAINT_FILES_FORMAT_VERSION]);
    expect(LYL_PAINT_FILES_FORMAT_VERSION).toBeGreaterThan(LYL_SETTING_PICTURES_FORMAT_VERSION);
    expect(paintIn(bytes)).toHaveLength(2);
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].groupedShapes![0].paint).toEqual(fine);
    expect(restored.shapes[1].edgeTreatmentHistory![0].before.paint).toEqual(fine);
    expect((restored.shapes[1].surfaceTexture as { imageOwn?: { data: string } }).imageOwn!.data).toBe(own.data);
    // The start page and the server look at such a package too.
    expect((await inspectLylProjectPackage(bytes, { bounded: true })).formatVersion).toBe(LYL_PAINT_FILES_FORMAT_VERSION);
    expect(await lylPackageFitsItsDirectory(bytes)).toBe(true);
    const renamed = await withLylProjectName(bytes, "Other");
    expect(documentOf(renamed).metadata.projectName).toBe("Other");
    expect((await importLylProject(renamed, { currentStateOnly: true })).shapes[0].groupedShapes![0].paint).toEqual(fine);
  }, 30_000);

  it("a package whose paint is missing, damaged or of an older version is refused", async () => {
    const bytes = await save(moved(fine, 20));
    const paintOf = (document: LylProjectDocumentV1) => document.states[0].nodes.find((node) => node.definition.paint)!.definition;
    const swap = async (content: unknown) => {
      const text = strToU8(JSON.stringify(content));
      const sha256 = Buffer.from(await crypto.subtle.digest("SHA-256", text)).toString("hex");
      return rewrite(bytes, (document, files) => {
        const asset = document.assets.find((entry) => entry.kind === "paint")!;
        files[asset.path] = text;
        Object.assign(asset, { byteLength: text.byteLength, sha256 });
      });
    };
    await expect(importLylProject(rewrite(bytes, (document) => { document.formatVersion = 5; }))).rejects.toThrow("does not carry paint in files");
    await expect(importLylProject(rewrite(bytes, (document) => { paintOf(document).paint = [{ strokesAssetId: "gone" }]; }))).rejects.toThrow("missing some of its paint");
    await expect(importLylProject(await swap([{ mode: "faces" }]))).rejects.toThrow("damaged paint");
    await expect(importLylProject(await swap({}))).rejects.toThrow("damaged paint");
    await expect(importLylProject(rewrite(bytes, (document) => {
      const paint = paintOf(document).paint as unknown[];
      paintOf(document).paint = Array.from({ length: PAINT_MAX_STORED_STROKES }, () => circle(1)).concat(paint as never);
    }))).rejects.toThrow("paint strokes");
  }, 30_000);
});
