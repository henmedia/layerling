import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/editorSketchCad", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/editorSketchCad")>();
  return {
    ...actual,
    cadShapeFromSketchProfile: async (sketchProfile: SketchProfile, height: number, existing?: WorkplaneShape | null): Promise<WorkplaneShape> =>
      canonicalizeShape({
        ...(existing ?? {}),
        id: existing?.id ?? "stub-sketch",
        name: existing?.name ?? "Sketch",
        kind: "box",
        color: existing?.color ?? "#2f3034",
        x: existing?.x ?? 0,
        z: existing?.z ?? 0,
        elevation: existing?.elevation ?? 0,
        size: 10,
        width: 10,
        depth: 10,
        height,
        rotation: 0,
        sketchProfile,
      }),
  };
});

import { fanShape, regeneratedFanShape } from "@/lib/editorFan";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { qrCodeShape, regeneratedQrCodeShape } from "@/lib/editorQrCode";
import { sbcBoardShape, regeneratedSbcBoardShape } from "@/lib/editorSbcBoard";
import { nameTagsFor, textLayerStack } from "@/lib/editorTextTags";
import { shapeFromRevolvedSketchProfile } from "@/lib/editorSketchCad";
import { FOLDING_HANDLE_DEFAULTS } from "@/lib/foldingHandle";
import { DEFAULT_FAN } from "@/lib/fans";
import { DEFAULT_SBC_BOARD } from "@/lib/sbcBoards";
import { loadTextFonts } from "@/lib/textFonts";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
});

describe("lib builders preserve shape metadata and color on regeneration", () => {
  it("regeneratedFoldingHandleShape preserves custom color and metadata", () => {
    const base = foldingHandleShape(FOLDING_HANDLE_DEFAULTS);
    const styled: WorkplaneShape = {
      ...base,
      color: "#ff5500",
      listFolder: "Hardware",
      finish: "matte",
      transparent: true,
    };
    const rebuilt = regeneratedFoldingHandleShape(styled, { ...FOLDING_HANDLE_DEFAULTS, gripLength: 90 });
    expect(rebuilt.color).toBe("#ff5500");
    expect(rebuilt.listFolder).toBe("Hardware");
    expect(rebuilt.finish).toBe("matte");
    expect(rebuilt.transparent).toBe(true);
  });

  it("regeneratedFanShape preserves listFolder, finish, and transparent", async () => {
    const base = await fanShape(DEFAULT_FAN, 200_000);
    const styled: WorkplaneShape = {
      ...base,
      listFolder: "Cooling",
      finish: "silk",
      transparent: true,
    };
    const rebuilt = await regeneratedFanShape(styled, { ...DEFAULT_FAN, clearance: 0.4 }, 200_000);
    expect(rebuilt.listFolder).toBe("Cooling");
    expect(rebuilt.finish).toBe("silk");
    expect(rebuilt.transparent).toBe(true);
  });

  it("regeneratedSbcBoardShape preserves listFolder, finish, and transparent", async () => {
    const base = await sbcBoardShape(DEFAULT_SBC_BOARD, 200_000);
    const styled: WorkplaneShape = {
      ...base,
      listFolder: "Boards",
      finish: "metallic",
      transparent: true,
    };
    const rebuilt = await regeneratedSbcBoardShape(styled, { ...DEFAULT_SBC_BOARD, clearance: 0.5 }, 200_000);
    expect(rebuilt.listFolder).toBe("Boards");
    expect(rebuilt.finish).toBe("metallic");
    expect(rebuilt.transparent).toBe(true);
  });

  it("regeneratedQrCodeShape preserves listFolder, finish, and transparent", async () => {
    const settings = {
      text: "https://layerling.com",
      style: "code" as const,
      codeHeight: 1.5,
      plateThickness: 2,
      margin: 2,
      errorCorrection: "M" as const,
      cornerRadius: 2,
    };
    const base = await qrCodeShape(settings, 40, 200_000);
    const styled: WorkplaneShape = {
      ...base,
      listFolder: "Labels",
      finish: "matte",
      transparent: true,
    };
    const rebuilt = await regeneratedQrCodeShape(styled, { ...settings, text: "https://layerling.com/v2" }, 200_000);
    expect(rebuilt.listFolder).toBe("Labels");
    expect(rebuilt.finish).toBe("matte");
    expect(rebuilt.transparent).toBe(true);
  });

  it("shapeFromRevolvedSketchProfile preserves listFolder, finish, transparent, and pinnedSizes", async () => {
    const profile: SketchProfile = {
      points: [
        { id: "p1", x: -10, z: 0 },
        { id: "p2", x: -5, z: 0 },
        { id: "p3", x: -5, z: 10 },
        { id: "p4", x: -10, z: 10 },
      ],
      segments: [
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "s2", startId: "p2", endId: "p3", kind: "line" },
        { id: "s3", startId: "p3", endId: "p4", kind: "line" },
        { id: "s4", startId: "p4", endId: "p1", kind: "line" },
      ],
    };
    const base = await shapeFromRevolvedSketchProfile(profile, { angle: 360, segments: 24 });
    const styled: WorkplaneShape = {
      ...base,
      listFolder: "Turned",
      finish: "glossy",
      transparent: true,
      pinnedSizes: { width: true },
    };
    const rebuilt = await shapeFromRevolvedSketchProfile(profile, { angle: 180, segments: 24 }, styled);
    expect(rebuilt.listFolder).toBe("Turned");
    expect(rebuilt.finish).toBe("glossy");
    expect(rebuilt.transparent).toBe(true);
    expect(rebuilt.pinnedSizes).toEqual({ width: true });
  });

  it("nameTagsFor preserves listFolder, finish, and transparent on generated tags", () => {
    const source: WorkplaneShape = {
      id: "txt-1",
      name: "Alice",
      kind: "text",
      text: "Alice",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 10,
      height: 3,
      rotation: 0,
      listFolder: "Tags",
      finish: "matte",
      transparent: true,
    };
    const stack = textLayerStack(source)!;
    const tags = nameTagsFor(stack, ["Alice", "Bob"], 5, { id: source.id, ids: [] }, source);
    expect(tags).toHaveLength(2);
    for (const tag of tags) {
      expect(tag.listFolder).toBe("Tags");
      expect(tag.finish).toBe("matte");
      expect(tag.transparent).toBe(true);
    }
  });
});
