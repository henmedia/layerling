import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { SURFACE_TEXTURE_MAX_MASK_TRIANGLES } from "@/lib/surfaceTexture";
import { surfaceTextureMaskOf, surfaceTextureMasksFor } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Thirty-fifth whole-project check, package 01: a mask too dense to be one, and a picture read while another window opens. */

const editor = readFileSync(join(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

const body = (kind: "thread" | "box", more: Partial<WorkplaneShape>) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset(kind)!), id: kind, x: 0, z: 0, elevation: 0, ...more } as WorkplaneShape);

describe("a body marked as a mask that has too many triangles", () => {
  const dense = body("thread", { name: "Long thread", height: 80, surfaceTextureMask: "exclude" });

  it("is named instead of being left out without a word", () => {
    expect(meshForShape(dense).faces.length).toBeGreaterThan(SURFACE_TEXTURE_MAX_MASK_TRIANGLES);
    expect(() => surfaceTextureMaskOf(dense, "exclude")).toThrow("Long thread has too many faces to be a mask");
    expect(() => surfaceTextureMasksFor(body("box", {}), [dense])).toThrow("Long thread has too many faces to be a mask");
    // Out of the body's reach it has no say.
    expect(surfaceTextureMasksFor(body("box", { x: 500 }), [dense])).toEqual([]);
  });

  it("is told in the window with its own name and counts", () => {
    expect(editor).toMatch(/error instanceof SurfaceTextureMaskTooDenseError\) \{\s+return t\("status\.surfaceFailed", \{ error: `\$\{displayShapeName\(error\.shape\)\}: \$\{t\("status\.shapeTooDense"/);
  });
});

describe("a picture still being read for an icon tag", () => {
  it("does not take the place of a QR code or tool insert window opened meanwhile", () => {
    const opened = [...editor.matchAll(/\n +set(?:QrCode|ToolInsert)PanelOpen\(true\);/g)];
    expect(opened.length).toBe(5);
    // Counted up, as where the icon tag's own window opens: replaceIconSvg then finds that it is no longer wanted.
    for (const { index } of opened) expect(editor.slice(index - 260, index)).toContain("iconTagReadRunRef.current += 1;");
  });
});
