import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as mcpShapeSettings from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp11-01: keyhole MCP update_object clamping", () => {
  const keyholeAsset = toolbarShapeAssets.find((asset) => asset.kind === "keyhole")!;
  const makeKeyhole = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
    ...makeShapeFromAsset(keyholeAsset, { x: 0, z: 0, elevation: 0 }),
    ...overrides,
  });

  it("clamps keyholeShank and keyholeLip against the resulting head hole and depth", () => {
    const fn = (mcpShapeSettings as Record<string, unknown>).mcpKeyholeSettingsPatch as
      | ((target: WorkplaneShape, patch: Partial<WorkplaneShape>) => Partial<WorkplaneShape>)
      | undefined;
    expect(typeof fn).toBe("function");

    const kh = makeKeyhole({ width: 8.5, depth: 16.5, height: 5.5, keyholeShank: 4.5, keyholeLip: 2 });

    // Oversized shank and lip sent directly are clamped to head - 0.2 and height - 0.2
    expect(fn!(kh, { keyholeShank: 20, keyholeLip: 10 })).toEqual({ keyholeShank: 8.3, keyholeLip: 5.3 });

    // Shrinking width or height clamps existing stored shank and lip
    expect(fn!(kh, { width: 4, height: 1.5 })).toEqual({ keyholeShank: 3.8, keyholeLip: 1.3 });

    // Tiny box keeps shank <= head/2 and lip <= height/2
    expect(fn!(kh, { width: 0.08, depth: 0.2, height: 0.08, keyholeShank: 0.1, keyholeLip: 0.2 })).toEqual({
      keyholeShank: 0.04,
      keyholeLip: 0.04,
    });

    // Same valid values sent again change nothing
    expect(fn!(kh, { keyholeShank: 4.5, keyholeLip: 2 })).toEqual({});
    expect(fn!(kh, { x: 12 })).toEqual({});

    // Non-keyhole shapes are untouched
    const box: WorkplaneShape = { ...kh, kind: "box" };
    expect(fn!(box, { width: 4 })).toEqual({});
  });

  it("wires mcpKeyholeSettingsPatch into LayerlingEditor update_object", () => {
    const editorPath = path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx");
    const source = readFileSync(editorPath, "utf8");
    expect(source.includes("mcpKeyholeSettingsPatch(target, patch)")).toBe(true);
  });
});
