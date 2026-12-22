// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import * as LayerlingEditorModule from "@/components/LayerlingEditor";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp30-08: builtPartFontState refreshes pictureFrame part count when Manifold loads", () => {
  it("includes loadedManifoldRuntime() in builtPartFontState for pictureFrame as well as text", () => {
    const editor = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = editor.indexOf("function builtPartFontState(");
    expect(start).toBeGreaterThan(-1);
    const end = editor.indexOf("\n}", start) + 2;
    const fnBody = editor.slice(start, end);
    expect(fnBody).toContain("pictureFrame");
    expect(fnBody).toContain("loadedManifoldRuntime()");

    const builtPartFontState = (LayerlingEditorModule as Record<string, unknown>).builtPartFontState as
      | ((shape: WorkplaneShape) => string)
      | undefined;
    expect(typeof builtPartFontState).toBe("function");

    const frameAsset = toolbarShapeAssets.find((a) => a.kind === "pictureFrame")!;
    const frame: WorkplaneShape = {
      ...makeShapeFromAsset(frameAsset),
      ...pictureFrameNaturalSize({ pictures: "joined", turnButtons: "one" }),
      pictureFrame: { pictures: "joined", turnButtons: "one" },
    };
    const box = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "box")!);
    const text = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.kind === "text")!);

    // Before Manifold loads, pictureFrame state must encode the Manifold state ("0"), not "".
    expect(loadedManifoldRuntime()).toBeNull();
    const before = builtPartFontState!(frame);
    expect(before).toBe("0");
    // Control: plain shapes still return "" and text still carries font:manifold.
    expect(builtPartFontState!(box)).toBe("");
    expect(builtPartFontState!(text)).toMatch(/^\d+:0$/);

    // Once Manifold loads, pictureFrame's state key changes so builtPartCounts does not reuse the pre-Manifold count.
    rememberManifoldRuntime({} as never);
    try {
      const after = builtPartFontState!(frame);
      expect(after).toBe("1");
      expect(after).not.toBe(before);
      expect(builtPartFontState!(box)).toBe("");
      expect(builtPartFontState!(text)).toMatch(/^\d+:1$/);
    } finally {
      rememberManifoldRuntime(null as never);
    }
  });
});
