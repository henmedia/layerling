import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { calibrateImage } from "@/lib/sketchImageTransform";
import { sketchNumbersUsable } from "@/lib/sketchNumbers";
import { sketchPolarPoint } from "@/lib/sketchPolar";
import { resizeSketchPointsToSize } from "@/lib/sketchSelectionResize";
import type { SketchImage, SketchPoint, SketchProfile } from "@/types/layerling";

/* GP34: a size or an angle of three hundred digits typed in the sketch gave points at no place at all (NaN), and the sketch was lost with them. */
const points: SketchPoint[] = [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0, handleIn: { x: 8, z: 1 } }, { id: "c", x: 10, z: 5 }];
const image = { id: "i", name: "p.png", dataUrl: "data:", mimeType: "image/png", pixelWidth: 10, pixelHeight: 10, x: 3, z: 0, width: 10, depth: 10 } as SketchImage;
const sketch = (patch: Partial<SketchProfile> = {}): SketchProfile => ({ points, segments: [], images: [image], ...patch });

describe("numbers past every measure in the sketch (gp34-69)", () => {
  it("are told from a sketch that can be drawn", () => {
    expect(sketchNumbersUsable(sketch())).toBe(true);
    expect(sketchNumbersUsable(sketch({ images: undefined }))).toBe(true);
    expect(sketchNumbersUsable(sketch({ points: [{ ...points[0], ...sketchPolarPoint({ x: 0, z: 0 }, 10, 1e308) }] }))).toBe(false);
    const bounds = { minX: 0, maxX: 10, minZ: 0, maxZ: 5, width: 10, depth: 5, cx: 5, cz: 2.5 };
    expect(sketchNumbersUsable(sketch({ points: resizeSketchPointsToSize(points, bounds, "x", 1e308) }))).toBe(false);
    expect(sketchNumbersUsable(sketch({ points: resizeSketchPointsToSize(points, bounds, "x", 200) }))).toBe(true);
    expect(sketchNumbersUsable(sketch({ images: [{ ...image, ...calibrateImage(image, { x: 0, z: 0 }, { x: 0.5, z: 0 }, 1e308)! }] }))).toBe(false);
    expect(sketchNumbersUsable(sketch({ points: [{ ...points[1], handleIn: { x: Number.NaN, z: 0 } }] }))).toBe(false);
  });

  it("do not get into the sketch, and a typed line that has no end is refused in its field", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const commit = editor.indexOf("const commitSketchProfile = useCallback(");
    const asked = editor.indexOf("sketchNumbersUsable(snapshot)", commit);
    expect(asked).toBeGreaterThan(commit);
    expect(asked).toBeLessThan(editor.indexOf("setSketchProfile(snapshot);", commit));
    const workspace = readFileSync(path.resolve("apps/web/src/components/SketchWorkspace.tsx"), "utf8");
    expect(workspace).toContain("!(Math.abs(typedLineTarget.x) <= reach.halfWidth + 1e-6 && Math.abs(typedLineTarget.z) <= reach.halfDepth + 1e-6)");
  });
});
