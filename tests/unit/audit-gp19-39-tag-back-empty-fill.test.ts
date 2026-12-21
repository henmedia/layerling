import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes, type TextLayer } from "@/lib/textLayers";
import { ICON_TAG_LAYERS } from "@/lib/iconTag";
import { flushSketchSolid, sketchBackInfo } from "@/lib/flushSketch";
import { textBackFit } from "@/lib/textFill";
import { localIdBase } from "@/lib/localIds";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchPoint, SketchProfile, SketchSegment, TagBack, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
const buildCalls: Array<{ backFill?: boolean; backDepth?: number; height: number }> = [];

vi.mock("@/lib/editorMeshCore", async (original) => {
  const actual = await original<typeof import("@/lib/editorMeshCore")>();
  return { ...actual, getManifoldRuntime: async () => runtime };
});

vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchProfile: vi.fn(async (profile: SketchProfile, height: number) => {
    buildCalls.push({ backFill: profile.backFill, backDepth: profile.back?.depth, height });
    if (profile.flush?.pocket || profile.back) {
      const solid = flushSketchSolid(runtime, profile, Math.max(0.1, height));
      if (!solid) throw new Error("sketch.strokeEmpty");
    }
    return canonicalizeShape({
      id: "built",
      name: "Sketch",
      kind: "mesh",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      width: 20,
      depth: 20,
      height: Math.max(0.1, height),
      size: 20,
      rotation: 0,
      sketchProfile: profile,
      sketchOperation: "extrude",
    });
  }),
}));

import { layeredIconShape } from "@/lib/editorTextTags";

function square(size: number): SketchProfile {
  const half = size / 2;
  const points: SketchPoint[] = [
    { id: "a", x: -half, z: -half },
    { id: "b", x: half, z: -half },
    { id: "c", x: half, z: half },
    { id: "d", x: -half, z: half },
  ];
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `s${i}`,
    kind: "line",
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
  }));
  return { points, segments };
}

const place = { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
const back: TagBack = { text: "06 30", size: 4, depth: 0.8, fill: "#ffffff" };

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

describe("Audit gp19-39: back-text fill skipped when depth is 0 or back room is empty", () => {
  it("omits the fill part on an icon tag whose bottom layer is too thin (plain and flush)", async () => {
    const area = square(40);
    buildCalls.length = 0;
    const thinPlain = await layeredIconShape(
      area,
      [{ grow: 3, height: 0.4, color: "#2b2b2b", silhouette: true }],
      place,
      [],
      "icon-thin",
      { locked: false, hidden: false, name: "Thin" },
      null,
      null,
      back,
    );
    expect(buildCalls.some((c) => c.backFill)).toBe(false);
    expect(thinPlain.sketchProfile?.backFill).toBeUndefined();
    expect(thinPlain.groupedShapes).toBeUndefined();

    buildCalls.length = 0;
    const thinFlush = await layeredIconShape(
      area,
      [
        { grow: 0, height: 0.8, color: "#ffffff" },
        { grow: 3, height: 1.2, color: "#2b2b2b", silhouette: true },
      ],
      place,
      [],
      "icon-thin-flush",
      { locked: false, hidden: false, name: "ThinFlush" },
      null,
      { depth: 0.8 },
      back,
    );
    expect(buildCalls.some((c) => c.backFill)).toBe(false);
    expect(thinFlush.groupedShapes!.some((part) => part.sketchProfile?.backFill)).toBe(false);
  });

  it("omits the fill part without throwing on a tiny icon tag whose back room is empty", async () => {
    const tiny = square(2);
    const info = sketchBackInfo(runtime, { ...tiny, back });
    expect(info?.empty).toBe(true);
    buildCalls.length = 0;
    const tag = await layeredIconShape(
      tiny,
      [{ grow: 0, height: 3, color: "#2b2b2b" }],
      place,
      [],
      "icon-tiny",
      { locked: false, hidden: false, name: "Tiny" },
      null,
      null,
      back,
    );
    expect(buildCalls.some((c) => c.backFill)).toBe(false);
    expect(tag.groupedShapes).toBeUndefined();
  });

  it("omits the fill part on a tiny name tag whose back room is empty", () => {
    const tinyText: WorkplaneShape = canonicalizeShape({
      id: "nt-tiny",
      name: "Tiny",
      kind: "text",
      color: "#2b2b2b",
      x: 0,
      z: 0,
      elevation: 0,
      width: 2,
      depth: 2,
      height: 3,
      size: 2,
      rotation: 0,
      text: "I",
      font: "Sans",
    });
    const parts = textLayerShapes(tinyText, [{ grow: 0, height: 3, color: "#2b2b2b" }], [], null, null, back);
    expect(textBackFit(runtime, parts[0]).empty).toBe(true);
    expect(parts.some((part) => part.textBackFill)).toBe(false);
  });

  it("still builds the fill part with a distinct localIdBase on a normal bundled icon tag", async () => {
    const area = square(40);
    const layers: TextLayer[] = ICON_TAG_LAYERS.map((l) => ({ ...l }));
    const tag = await layeredIconShape(
      area,
      layers,
      place,
      ["top-ungroup-111", "mid-ungroup-222", "bot-ungroup-333"],
      "icon-ok",
      { locked: false, hidden: false, name: "Ok" },
      null,
      null,
      back,
    );
    const bottom = tag.groupedShapes!.find((part) => part.sketchProfile?.back && !part.sketchProfile?.backFill)!;
    const fill = tag.groupedShapes!.find((part) => part.sketchProfile?.backFill)!;
    expect(fill).toBeDefined();
    expect(localIdBase(fill.id)).not.toBe(localIdBase(bottom.id));
    expect(DEFAULT_TEXT_LAYERS.length).toBeGreaterThan(0);
  });
});
