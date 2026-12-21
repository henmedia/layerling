import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, inspectLylProjectPackage, LYL_SCHEMA_ID } from "@/lib/lylProject";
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
        lockAspect: true,
        locked: false,
        ...imagePatch,
      }],
    },
  } as unknown as WorkplaneShape;
}

function plateShape(platePatch: Record<string, unknown> = {}): WorkplaneShape {
  return {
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
    imagePlate: {
      dataUrl: PNG,
      mimeType: "image/png",
      pixelWidth: 4,
      pixelHeight: 4,
      ...platePatch,
    },
  } as unknown as WorkplaneShape;
}

async function mutatedPackage(shapes: WorkplaneShape[], mutate: (doc: Record<string, unknown>) => void) {
  const archive = await exportLylProject({
    projectId: "p-gp29-07",
    projectName: "Image validation",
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

function legacyV0(shapes: unknown[]) {
  return strToU8(JSON.stringify({
    schema: LYL_SCHEMA_ID,
    formatVersion: 0,
    project: { id: "v0", name: "Legacy", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000 },
    shapes,
    history: [{ shapes, selectedIds: [] }],
    historyIndex: 0,
  }));
}

describe("Audit gp29-07: .lyl sketch picture, imagePlate, and image asset checks", () => {
  it("inspectLylProjectPackage rejects missing or non-image assetId on imagePlate and sketchProfile.images", async () => {
    const inlinePlate = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: Record<string, unknown> }> }>;
      for (const state of states) {
        for (const node of state.nodes) {
          node.definition.imagePlate = { dataUrl: "javascript:alert(1)", mimeType: "image/png", pixelWidth: 4, pixelHeight: 4 };
        }
      }
    });
    await expect(inspectLylProjectPackage(inlinePlate, { bounded: true })).rejects.toThrow(/has a missing image asset/);

    const inlineSketchImage = await mutatedPackage([sketchWithImage()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { sketchProfile: { images: Array<Record<string, unknown>> } } }> }>;
      for (const state of states) {
        for (const node of state.nodes) {
          delete node.definition.sketchProfile.images[0].assetId;
          node.definition.sketchProfile.images[0].dataUrl = "javascript:alert(1)";
        }
      }
    });
    await expect(inspectLylProjectPackage(inlineSketchImage, { bounded: true })).rejects.toThrow(/has a missing image asset/);

    const wrongKindSketchImage = await mutatedPackage([sketchWithImage()], (doc) => {
      const assets = doc.assets as Array<{ kind: string }>;
      assets[0].kind = "brep";
    });
    await expect(inspectLylProjectPackage(wrongKindSketchImage, { bounded: true })).rejects.toThrow(/has a missing image asset/);
  });

  it("rejects image assets with missing, non-string, or delimiter-injected mediaType while keeping valid MIME types", async () => {
    for (const badMediaType of [undefined, "", 123, "image/png;charset=utf-8", "image/png,evil", "image/png text/html"]) {
      const bad = await mutatedPackage([sketchWithImage()], (doc) => {
        const assets = doc.assets as Array<Record<string, unknown>>;
        if (badMediaType === undefined) delete assets[0].mediaType;
        else assets[0].mediaType = badMediaType;
      });
      await expect(inspectLylProjectPackage(bad, { bounded: true })).rejects.toThrow(/invalid media type/i);
      await expect(importLylProject(bad)).rejects.toThrow(/invalid media type/i);
    }

    const svgValid = await mutatedPackage([sketchWithImage()], (doc) => {
      const assets = doc.assets as Array<Record<string, unknown>>;
      assets[0].mediaType = "image/svg+xml";
    });
    await expect(inspectLylProjectPackage(svgValid, { bounded: true })).resolves.toBeTruthy();
    await expect(importLylProject(svgValid)).resolves.toBeTruthy();
  });

  it("rejects malformed imagePlate mimeType and negative or non-finite pixel dimensions while keeping 0x0 SVG and omitted fields", async () => {
    const badMime = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { imagePlate: Record<string, unknown> } }> }>;
      states[0].nodes[0].definition.imagePlate.mimeType = 42;
    });
    await expect(inspectLylProjectPackage(badMime, { bounded: true })).rejects.toThrow(/imagePlate\.mimeType must be a string/);

    const negPixel = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { imagePlate: Record<string, unknown> } }> }>;
      states[0].nodes[0].definition.imagePlate.pixelWidth = -1;
    });
    await expect(inspectLylProjectPackage(negPixel, { bounded: true })).rejects.toThrow(/imagePlate has negative pixel dimensions/);

    const badPixel = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { imagePlate: Record<string, unknown> } }> }>;
      states[0].nodes[0].definition.imagePlate.pixelHeight = "wide";
    });
    await expect(inspectLylProjectPackage(badPixel, { bounded: true })).rejects.toThrow(/imagePlate\.pixelHeight must be a finite number/);

    // Controls: 0x0 (SVG) and omitted pixelWidth/pixelHeight stay accepted.
    const svgZero = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { imagePlate: Record<string, unknown> } }> }>;
      states[0].nodes[0].definition.imagePlate.pixelWidth = 0;
      states[0].nodes[0].definition.imagePlate.pixelHeight = 0;
    });
    await expect(importLylProject(svgZero)).resolves.toBeTruthy();

    const omittedPixels = await mutatedPackage([plateShape()], (doc) => {
      const states = doc.states as Array<{ nodes: Array<{ definition: { imagePlate: Record<string, unknown> } }> }>;
      delete states[0].nodes[0].definition.imagePlate.pixelWidth;
      delete states[0].nodes[0].definition.imagePlate.pixelHeight;
    });
    await expect(importLylProject(omittedPixels)).resolves.toBeTruthy();
  });

  it("rejects non-data or malformed dataUrl on imagePlate and sketchProfile.images in legacy v0 JSON projects", async () => {
    for (const badUrl of ["javascript:alert(1)", "https://evil.example/x.png", "data:image/png;base64,!!!bad!!!", 123, undefined]) {
      await expect(importLylProject(legacyV0([plateShape({ dataUrl: badUrl })]))).rejects.toThrow("Embedded image has an invalid data URL");
      await expect(importLylProject(legacyV0([sketchWithImage({ dataUrl: badUrl })]))).rejects.toThrow("Embedded image has an invalid data URL");
    }

    // Controls: valid PNG and unescaped-% SVG data URLs in legacy v0 JSON still open.
    const validPng = await importLylProject(legacyV0([plateShape(), sketchWithImage()]));
    expect(validPng.shapes).toHaveLength(2);
    expect(validPng.shapes[0].imagePlate?.dataUrl).toBe(PNG);
    expect(validPng.shapes[1].sketchProfile?.images?.[0]?.dataUrl).toBe(PNG);

    const svgUrl = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100%"></svg>';
    const validSvg = await importLylProject(legacyV0([plateShape({ dataUrl: svgUrl, mimeType: "image/svg+xml", pixelWidth: 0, pixelHeight: 0 })]));
    expect(validSvg.shapes[0].imagePlate?.dataUrl).toBe(svgUrl);
  });
});
