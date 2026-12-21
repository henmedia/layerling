import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const PNG = "data:image/png;base64,AAECAwQ=";

function sketchWithImage(imagePatch: Record<string, unknown> = {}): WorkplaneShape {
  return {
    id: "sk-1",
    name: "Sketch",
    kind: "sketch",
    color: "#d41721",
    x: 0,
    z: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    rotation: 0,
    sketchProfile: {
      points: [
        { id: "p1", x: 0, z: 0 },
        { id: "p2", x: 10, z: 0 },
        { id: "p3", x: 0, z: 10 },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2" },
        { id: "s2", startId: "p2", endId: "p3" },
        { id: "s3", startId: "p3", endId: "p1" },
      ],
      images: [{
        id: "img-1",
        name: "ref.png",
        dataUrl: PNG,
        mimeType: "image/png",
        pixelWidth: 4,
        pixelHeight: 4,
        x: 0,
        z: 0,
        width: 10,
        depth: 10,
        opacity: 0.7,
        brightness: 0.2,
        contrast: 1.5,
        rotation: 15,
        crop: { left: 0.1, top: 0, right: 0.1, bottom: 0 },
        lockAspect: true,
        locked: false,
        ...imagePatch,
      }],
    },
  } as unknown as WorkplaneShape;
}

async function mutatedPackage(shapes: WorkplaneShape[], mutate: (doc: Record<string, unknown>) => void) {
  const archive = await exportLylProject({
    projectId: "p-gp26-08",
    projectName: "Sketch image validation",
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
  const doc = JSON.parse(strFromU8(files["project.json"])) as Record<string, unknown>;
  mutate(doc);
  files["project.json"] = strToU8(JSON.stringify(doc));
  return zipSync(files, { level: 0 });
}

function mutateSketchProfile(doc: Record<string, unknown>, fn: (sp: Record<string, unknown>) => void) {
  const states = doc.states as Array<{ nodes: Array<{ definition: { sketchProfile: Record<string, unknown> } }> }>;
  for (const state of states) {
    for (const node of state.nodes) fn(node.definition.sketchProfile);
  }
}

describe("Audit gp26-08: malformed .lyl sketch pictures and packaged imagePlate assets", () => {
  it("rejects non-array and non-object sketchProfile.images cleanly instead of throwing TypeError", async () => {
    for (const bad of [{ bad: 1 }, "not-a-list", 42]) {
      const bytes = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => { sp.images = bad; }));
      await expect(importLylProject(bytes)).rejects.toThrow(/\.images must be a list/);
    }
    for (const badEntry of [null, 42, "img"]) {
      const bytes = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => { sp.images = [badEntry]; }));
      await expect(importLylProject(bytes)).rejects.toThrow(/\.images\[0\] must be an object/);
    }
  });

  it("rejects sketch images with missing/duplicate ids or invalid geometry fields", async () => {
    const missingId = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      delete (sp.images as Array<Record<string, unknown>>)[0].id;
    }));
    await expect(importLylProject(missingId)).rejects.toThrow(/\.images\[0\]\.id must be a non-empty string/);

    const dupId = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      const img = (sp.images as Array<Record<string, unknown>>)[0];
      sp.images = [img, { ...img }];
    }));
    await expect(importLylProject(dupId)).rejects.toThrow(/contains duplicate image ID/);

    const badCoord = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      (sp.images as Array<Record<string, unknown>>)[0].x = "nope";
    }));
    await expect(importLylProject(badCoord)).rejects.toThrow(/\.images\[0\]\.x must be a finite number/);

    const badWidth = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      (sp.images as Array<Record<string, unknown>>)[0].width = -5;
    }));
    await expect(importLylProject(badWidth)).rejects.toThrow(/has non-positive dimensions/);

    const badPixel = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      (sp.images as Array<Record<string, unknown>>)[0].pixelWidth = -1;
    }));
    await expect(importLylProject(badPixel)).rejects.toThrow(/has negative pixel dimensions/);

    // An SVG picture reports 0 x 0 pixels; such a sketch was saved and opened before and must still open.
    const svgSized = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      (sp.images as Array<Record<string, unknown>>)[0].pixelWidth = 0;
      (sp.images as Array<Record<string, unknown>>)[0].pixelHeight = 0;
    }));
    await expect(importLylProject(svgSized)).resolves.toBeTruthy();

    const badLocked = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      (sp.images as Array<Record<string, unknown>>)[0].locked = "yes";
    }));
    await expect(importLylProject(badLocked)).rejects.toThrow(/\.images\[0\]\.locked must be true or false/);
  });

  it("rejects a packaged .lyl imagePlate lacking assetId (such as an inline javascript: dataUrl)", async () => {
    const box: WorkplaneShape = {
      id: "plate-1",
      name: "Photo",
      kind: "box",
      color: "#ffffff",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 1,
      rotation: 0,
      imagePlate: { dataUrl: PNG, mimeType: "image/png", pixelWidth: 4, pixelHeight: 4 },
    } as unknown as WorkplaneShape;
    const crafted = await mutatedPackage([box], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: Record<string, unknown> }> }>;
      for (const state of states) {
        for (const node of state.nodes) {
          node.definition.imagePlate = { dataUrl: "javascript:alert(1)", mimeType: "image/png", pixelWidth: 4, pixelHeight: 4 };
        }
      }
    });
    await expect(importLylProject(crafted)).rejects.toThrow(/has a missing image asset/);
  });

  it("throws a clean error when exporting a sketch image with malformed base64 dataUrl", async () => {
    const broken = sketchWithImage({ dataUrl: "data:image/png;base64,!!!invalid!!!" });
    await expect(exportLylProject({
      projectId: "p-bad-b64",
      projectName: "Bad base64",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [broken],
      history: [editorHistoryEntry([broken], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    })).rejects.toThrow("Embedded image has an invalid data URL");
  });

  it("keeps valid sketch pictures and tolerant tone values opening unchanged", async () => {
    const bytes = await mutatedPackage([sketchWithImage()], (doc) => mutateSketchProfile(doc, (sp) => {
      // #2914 (903fec95e): broken brightness/contrast from a file stays accepted and treated as unchanged by imageTone.
      (sp.images as Array<Record<string, unknown>>)[0].brightness = "broken";
    }));
    const restored = await importLylProject(bytes);
    const img = restored.shapes[0].sketchProfile?.images?.[0];
    expect(img?.id).toBe("img-1");
    expect(img?.dataUrl).toBe(PNG);
    expect(img?.width).toBe(10);
    expect(img?.depth).toBe(10);
    expect(img?.opacity).toBe(0.7);
  });
});
