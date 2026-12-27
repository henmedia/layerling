import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { offsetThroughOutlines } from "@/lib/outlineOffset";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const text = (more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "text-1",
  name: "Text",
  kind: "text",
  color: "#d97813",
  x: 0,
  z: 0,
  elevation: 0,
  width: 40,
  depth: 22,
  height: 4,
  size: 40,
  rotation: 0,
  text: "Ag",
  ...more,
});

describe("textOffsetAsFill refuses shrink distances that leave nothing of the letters", () => {
  it("returns null for a shrink that consumes all letter strokes, while keeping valid shrinks and grows", async () => {
    const shape = text();

    // Shrinking sideways by 5 mm consumes all strokes of 40x22 "Ag": must refuse like outlineOffsetPlan.
    expect(textOffsetAsFill(shape, 5, true, "round", true)).toBeNull();
    expect(await offsetThroughOutlines(shape, 5, true, "round", async () => null, { sideways: true })).toBeNull();

    // Shrinking in 3D on a taller text by 5 mm (height stays positive) also consumes all strokes.
    expect(textOffsetAsFill(text({ height: 20 }), 5, true, "round", false)).toBeNull();

    // Valid small shrink still returns the Narrower text fill.
    const validShrink = textOffsetAsFill(shape, 0.2, true, "round", true);
    expect(validShrink).not.toBeNull();
    expect(validShrink!.textStroke?.align).toBe("shrink");
    expect(validShrink!.textStroke?.width).toBeCloseTo(0.2, 6);

    // Growing is unaffected.
    const grown = textOffsetAsFill(shape, 5, false, "round", true);
    expect(grown).not.toBeNull();
    expect(grown!.textStroke?.align).toBe("grow");
  });
});
