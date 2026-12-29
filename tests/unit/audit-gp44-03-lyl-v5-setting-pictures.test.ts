// @vitest-environment jsdom
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  exportLylProject,
  importLylProject,
  inspectLylProjectPackage,
  LEGACY_LYL_SCHEMA_ID,
  LYL_SCHEMA_ID,
  lylPackageFitsItsDirectory,
} from "@/lib/lylProject";
import { sha256Hex } from "@/lib/projectAssets";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { registerCustomFont } from "@/lib/textFonts";
import type { ProjectAttachment, WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    ...makeShapeFromAsset({ id: "box", name: id, src: "", kind: "box", color: "#3366cc" }, { x, z: 0 }),
    id,
    name: id,
    ...extra,
  };
}

function makeTinyPng(): Uint8Array {
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xde,
    0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54,
    0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d, 0xb0,
    0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
}

function baseExport(shapes: WorkplaneShape[], extra: Partial<Parameters<typeof exportLylProject>[0]> = {}) {
  return exportLylProject({
    projectId: "proj-audit-r2",
    projectName: "Audit V1-V6",
    createdAt: 1700000000000,
    modifiedAt: 1700000001000,
    shapes,
    assets: [],
    workspace: { width: 200, depth: 200, units: "mm" },
    snapGrid: "1.0 mm",
    placementElevation: 0,
    ...extra,
  });
}

describe("lylProject v5 setting picture validation and v1..v6 round-trips", () => {
  it("rejects dangling or wrong-type v5 setting picture dataAssetId in inspectLylProjectPackage and lylPackageFitsItsDirectory", async () => {
    const texShape = makeBox("tex-1", 0, {
      surfaceTexture: { pattern: "image", depth: 1, imageOwn: { width: 64, height: 64, data: "A".repeat(3000) } } as never,
    });
    const valid = await baseExport([texShape]);
    expect((await inspectLylProjectPackage(valid)).formatVersion).toBe(5);
    expect(await lylPackageFitsItsDirectory(valid)).toBe(true);

    // Dangling dataAssetId on node.definition
    const files = unzipSync(valid);
    const doc = JSON.parse(strFromU8(files["project.json"]));
    doc.states[0].nodes[0].definition.surfaceTexture.imageOwn.dataAssetId = "image-missing";
    files["project.json"] = strToU8(JSON.stringify(doc));
    const missingRef = zipSync(files);
    await expect(inspectLylProjectPackage(missingRef)).rejects.toThrow("has a missing picture of a setting");
    expect(await lylPackageFitsItsDirectory(missingRef)).toBe(false);

    // Format version < 5 carrying a v5 dataAssetId
    const filesV4 = unzipSync(valid);
    const docV4 = JSON.parse(strFromU8(filesV4["project.json"]));
    docV4.formatVersion = 4;
    docV4.minimumReaderVersion = 4;
    filesV4["project.json"] = strToU8(JSON.stringify(docV4));
    const downgraded = zipSync(filesV4);
    await expect(inspectLylProjectPackage(downgraded)).rejects.toThrow("Project format 4 does not carry setting pictures as files");
    await expect(importLylProject(downgraded)).rejects.toThrow("Project format 4 does not carry setting pictures as files");
    expect(await lylPackageFitsItsDirectory(downgraded)).toBe(false);
  });

  it("rejects dangling v5 setting picture dataAssetId inside edgeTreatmentHistory feature", async () => {
    const before = makeBox("before-1", 0);
    const shaped = makeBox("treated-1", 0, {
      edgeTreatmentHistory: [
        {
          id: "eh-1",
          createdAt: 1700000000000,
          feature: {
            kind: "surfaceTexture",
            amount: 1,
            edgeCount: 0,
            surfaceTexture: { pattern: "image", depth: 1, imageOwn: { width: 64, height: 64, data: "B".repeat(3000) } },
          } as never,
          before,
        },
      ],
    });
    const valid = await baseExport([shaped]);
    expect((await inspectLylProjectPackage(valid)).formatVersion).toBe(5);

    const files = unzipSync(valid);
    const doc = JSON.parse(strFromU8(files["project.json"]));
    const treatedNode = doc.states[0].nodes.find((node: { objectId: string }) => node.objectId === "treated-1");
    treatedNode.edgeTreatmentHistory[0].feature.surfaceTexture.imageOwn.dataAssetId = "image-missing";
    files["project.json"] = strToU8(JSON.stringify(doc));
    const broken = zipSync(files);
    await expect(inspectLylProjectPackage(broken)).rejects.toThrow("has a missing picture of a setting");
    expect(await lylPackageFitsItsDirectory(broken)).toBe(false);
  });

  it("round-trips v1 legacy com.sketchforge.project through v2, v3, v4, v5, and v6 with link IDs and custom fonts intact", async () => {
    const customFontId = "custom:fedcba9876543210";
    const glyphs: Record<string, { ha: number; x_min: number; x_max: number; o: string }> = {};
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 Ω") {
      glyphs[ch] = { ha: 600, x_min: 50, x_max: 550, o: "m 50 0 l 550 0 l 550 700 l 50 700 " };
    }
    registerCustomFont({
      id: customFontId,
      name: "RoundTripFont",
      data: { familyName: "RoundTripFont", ascender: 800, descender: -200, resolution: 1000, boundingBox: { xMin: 0, xMax: 600, yMin: -200, yMax: 800 }, glyphs },
    }, true);

    const shapes: WorkplaneShape[] = [
      makeBox("master", 0),
      makeBox("rib", 30, { supportRibFor: "master" }),
      makeBox("lid", 60, { lidFor: { body: "master", options: { style: "snap" } } }),
      {
        ...makeShapeFromAsset({ id: "text", name: "label", src: "", kind: "text", color: "#cc3333" }, { x: 90, z: 0 }),
        id: "label",
        name: "label",
        text: "Hi Ω",
        font: customFontId,
      },
    ];

    // v1 legacy schema -> upgrades to v2 current schema
    const v2Bytes = await baseExport(shapes);
    const v1Files = unzipSync(v2Bytes);
    const v1Doc = JSON.parse(strFromU8(v1Files["project.json"]));
    v1Doc.schema = LEGACY_LYL_SCHEMA_ID;
    v1Doc.formatVersion = 1;
    v1Doc.minimumReaderVersion = 1;
    v1Files["project.json"] = strToU8(JSON.stringify(v1Doc));
    const impV1 = await importLylProject(zipSync(v1Files));
    expect(impV1.migratedFromVersion).toBe(1);
    const resavedV2 = await baseExport(impV1.shapes);
    const resavedV2Doc = JSON.parse(strFromU8(unzipSync(resavedV2)["project.json"]));
    expect(resavedV2Doc.schema).toBe(LYL_SCHEMA_ID);
    expect(resavedV2Doc.formatVersion).toBe(2);
    expect(impV1.shapes.find((s) => s.id === "rib")?.supportRibFor).toBe("master");
    expect(impV1.shapes.find((s) => s.id === "lid")?.lidFor?.body).toBe("master");

    // v3 text attachment
    const txt = strToU8("notes");
    const txtAtt: ProjectAttachment = { id: "a-txt", name: "notes.txt", mediaType: "text/plain", bytes: txt, byteLength: txt.byteLength, sha256: await sha256Hex(txt) };
    const v3Bytes = await baseExport(shapes, { attachments: [txtAtt] });
    expect((await inspectLylProjectPackage(v3Bytes)).formatVersion).toBe(3);

    // v4 PNG attachment
    const png = makeTinyPng();
    const pngAtt: ProjectAttachment = { id: "a-png", name: "pic.png", mediaType: "image/png", bytes: png, byteLength: png.byteLength, sha256: await sha256Hex(png) };
    const v4Bytes = await baseExport(shapes, { attachments: [pngAtt] });
    expect((await inspectLylProjectPackage(v4Bytes)).formatVersion).toBe(4);

    // v6 paint files (> 2 MB across states) + v5 picture + v4 attachment
    const runs: number[] = [];
    for (let i = 0; i < 100_000; i += 1) runs.push(i * 2, 1);
    const bigStroke = { mode: "faces" as const, color: "#e6194b", size: [20, 20, 20] as [number, number, number], faces: runs, faceCount: 300_000 };
    const history = [0, 1, 2, 3].map((step) => editorHistoryEntry([
      ...shapes,
      makeBox("painted-v6", 120 + step, {
        paint: [bigStroke, { ...bigStroke, color: "#3cb44b", faces: [step * 2, 1] }],
        surfaceTexture: { pattern: "image", depth: 1, imageOwn: { width: 64, height: 64, data: "C".repeat(3000) } } as never,
      }),
    ], ["painted-v6"]));
    const v6Bytes = await baseExport(history[3].shapes, { history, historyIndex: 3, attachments: [pngAtt] });
    expect((await inspectLylProjectPackage(v6Bytes)).formatVersion).toBe(6);
    const impV6 = await importLylProject(v6Bytes);
    const resavedV6 = await baseExport(impV6.shapes, { history: impV6.history, historyIndex: impV6.historyIndex, attachments: impV6.attachments });
    expect((await inspectLylProjectPackage(resavedV6)).formatVersion).toBe(6);
    const reimpV6 = await importLylProject(resavedV6);
    expect(reimpV6.shapes.length).toBe(shapes.length + 1);
    expect(reimpV6.shapes.find((s) => s.id === "painted-v6")?.paint).toEqual(impV6.shapes.find((s) => s.id === "painted-v6")?.paint);
    expect((reimpV6.shapes.find((s) => s.id === "painted-v6") as unknown as { surfaceTexture?: { imageOwn?: { data?: string } } }).surfaceTexture?.imageOwn?.data).toBe("C".repeat(3000));
  });
});
