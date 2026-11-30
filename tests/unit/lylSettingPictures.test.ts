import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, LYL_FORMAT_VERSION, LYL_SETTING_PICTURES_FORMAT_VERSION, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * One's own height picture of a surface texture (`imageOwn`) or a vase (`patternImage`) in the `.lyl` package: kept
 * as one file however many bodies, layers, remembered "before" bodies and undo states hold it, in a version 5
 * package; a design without such a picture is written as before.
 */

/** A picture of 512 x 512 grey values as the settings keep it: about 350,000 characters of Base64. */
function picture(seed: number) {
  const bytes = new Uint8Array(512 * 512);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = (index * 31 + seed * 97 + (index >> 9) * seed) & 255;
  return { width: 512, height: 512, data: Buffer.from(bytes).toString("base64") };
}

const own = picture(1);
const box = (id: string, patch: Record<string, unknown> = {}) => ({ id, name: id, kind: "box", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...patch }) as unknown as WorkplaneShape;
const texture = (image: unknown) => ({ pattern: "image", image: "own", imageOwn: image, depth: 0.6 });

/** A textured body as the tool leaves it: the settings on the body, on its last history step, and a layer on top. */
function textured(id: string, x: number): WorkplaneShape {
  return box(id, {
    x,
    surfaceTexture: texture(own),
    surfaceTextureLayers: [texture(own)],
    edgeTreatmentHistory: [{ id: `${id}-step`, createdAt: 1, feature: { kind: "surfaceTexture", amount: 0.6, edgeCount: 0, surfaceTexture: texture(own) }, before: box(id, { x }) }],
  });
}

function design(history: WorkplaneShape[][]) {
  const shapes = history[history.length - 1];
  return exportLylProject({
    projectId: "design-1", projectName: "Pictures", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes, history: history.map((state) => editorHistoryEntry(state, [])), historyIndex: history.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

const documentOf = (bytes: Uint8Array) => JSON.parse(strFromU8(unzipSync(bytes)["project.json"])) as LylProjectDocumentV1;
const picturesIn = (bytes: Uint8Array) => Object.keys(unzipSync(bytes)).filter((path) => path.endsWith(".lylpicture"));

describe("one's own height picture in a .lyl package", () => {
  it("is one file for every body, layer and undo state that holds it, and comes back as it went in", async () => {
    forgetProjectPackingCaches();
    const history = Array.from({ length: 20 }, (_, step) => [textured("a", step), box("b", { x: 50 })]);
    const bytes = await design(history);
    const document = documentOf(bytes);
    expect(document.formatVersion).toBe(LYL_SETTING_PICTURES_FORMAT_VERSION);
    expect(document.minimumReaderVersion).toBe(LYL_SETTING_PICTURES_FORMAT_VERSION);
    expect(picturesIn(bytes)).toHaveLength(1);
    const projectJson = unzipSync(bytes)["project.json"];
    // Three places a state (the body, its history step, its layer): 20 MB of text before, next to nothing now.
    expect(projectJson.byteLength).toBeLessThan(200_000);
    expect(strFromU8(projectJson)).not.toContain(own.data.slice(0, 200));
    process.stdout.write(`${JSON.stringify({ states: 20, projectJsonBytes: projectJson.byteLength, inlineWouldBe: 20 * 3 * own.data.length, packageBytes: bytes.byteLength })}\n`);

    const restored = await importLylProject(bytes);
    expect(restored.history).toHaveLength(20);
    for (const entry of restored.history) {
      const shape = entry.shapes[0] as unknown as { surfaceTexture: { imageOwn: typeof own }; surfaceTextureLayers: Array<{ imageOwn: typeof own }>; edgeTreatmentHistory: Array<{ feature: { surfaceTexture: { imageOwn: typeof own } } }> };
      for (const image of [shape.surfaceTexture.imageOwn, shape.surfaceTextureLayers[0].imageOwn, shape.edgeTreatmentHistory[0].feature.surfaceTexture.imageOwn]) {
        expect(image.width).toBe(512);
        expect(image.data === own.data).toBe(true);
        expect("dataAssetId" in image).toBe(false);
      }
    }
    // Saved again from what was loaded, and from the cache of the first save: the same file.
    const again = await design(restored.history.map((entry) => entry.shapes));
    expect(picturesIn(again)).toEqual(picturesIn(bytes));
    expect(documentOf(await design(history)).formatVersion).toBe(LYL_SETTING_PICTURES_FORMAT_VERSION);
  });

  it("keeps a vase's picture and a second picture apart, also in a group and a remembered body", async () => {
    forgetProjectPackingCaches();
    const other = picture(2);
    const vase = box("v", { kind: "vase", vase: { effect: "bild", patternImage: other } });
    const group = box("g", { kind: "mesh", groupedShapes: [textured("inner", 0), vase] });
    const bytes = await design([[group]]);
    expect(picturesIn(bytes)).toHaveLength(2);
    const [restored] = (await importLylProject(bytes)).shapes as unknown as Array<{ groupedShapes: Array<{ surfaceTexture?: { imageOwn: typeof own }; vase?: { patternImage: typeof own } }> }>;
    expect(restored.groupedShapes[0].surfaceTexture?.imageOwn.data === own.data).toBe(true);
    expect(restored.groupedShapes[1].vase?.patternImage.data === other.data).toBe(true);
  });

  it("writes a design without such a picture as before, and a small picture where it was", async () => {
    forgetProjectPackingCaches();
    const small = { width: 4, height: 4, data: Buffer.from(new Uint8Array(16).fill(7)).toString("base64") };
    const bytes = await design([[box("a", { surfaceTexture: texture(small) }), box("b")]]);
    expect(documentOf(bytes).formatVersion).toBe(LYL_FORMAT_VERSION);
    expect(picturesIn(bytes)).toHaveLength(0);
    expect(strFromU8(unzipSync(bytes)["project.json"])).toContain(small.data);
  });

  it("refuses a package whose picture file is gone", async () => {
    forgetProjectPackingCaches();
    const files = unzipSync(await design([[textured("a", 0)]]));
    const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    const asset = document.assets.find((entry) => entry.path.endsWith(".lylpicture"))!;
    document.assets = document.assets.filter((entry) => entry !== asset);
    delete files[asset.path];
    files["project.json"] = strToU8(JSON.stringify(document));
    await expect(importLylProject(zipSync(files))).rejects.toThrow();
  });
});
