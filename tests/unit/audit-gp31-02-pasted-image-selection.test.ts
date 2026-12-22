import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Audit round 31: a single picture pasted or duplicated in the sketch keeps the picture's settings open. */
describe("a pasted sketch picture", () => {
  const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
  const start = editor.indexOf("const insertSketchCopy = useCallback(");
  const body = editor.slice(start, editor.indexOf("}, [commitSketchProfile, sketchProfile]);", start));

  it("is selected as a picture when nothing else came with it", () => {
    expect(body).toContain("pasted.imageIds.length === 1 && !pasted.pointIds.length && !pasted.segmentIds.length");
    expect(body).toContain('loneImage ? { kind: "image", id: loneImage } : { kind: "multiple"');
  });
});
