import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { withPaintSince } from "@/components/workplane/groupColorsAsPaint";
import { meshForShape } from "@/lib/editorMeshCore";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { PaintStroke } from "@/lib/paint";
import { withRebasedPaint } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

const box = { id: "box", name: "box", kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0 } as unknown as WorkplaneShape;
const mesh = meshForShape(box);
const corners = mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner]));

function body(name: string) {
  const start = editor.indexOf(name);
  expect(start).toBeGreaterThan(-1);
  return editor.slice(start, start + 4000);
}

// Antigravity round 39, point 7.1: built again from the picture before its hollowing, a resized painted box lost the
// strokes laid since; a fillet taken back, alone or in a group, brought back the paint of its own time.
describe("paint through a hollowing built again and an edge step taken back", () => {
  it("gives the rebuilt hollow body the paint the body has now, where it lies", () => {
    expect(body("const rehollowedShape = useCallback")).toContain("return madeToKeep(() => withPaintSince(stale, placed));");
  });

  it("takes the strokes of now, and none of the picture's own that went since", () => {
    const stroke = (color: string, x: number) => ({ mode: "circle", size: [20, 20, 20], point: [x, 10, -10], normal: [0, 0, -1], diameter: 4, color }) as PaintStroke;
    const made = { ...splitShapeFromWorldPositions(box, corners, "body", "body")!, paint: [stroke("#00ff00", 5)] };
    const stale = { ...made, paint: [stroke("#0000ff", -5)] };
    expect(withPaintSince(stale, made).paint).toEqual(withRebasedPaint(stale, made).paint);
    expect(withPaintSince(stale, made).paint!.map(({ color }) => color)).toEqual(["#0000ff"]);
    expect(withPaintSince({ ...stale, paint: undefined }, made).paint).toBeUndefined();
  });

  it("carries the paint when an edge step is taken back, on a body and on a group built again", () => {
    expect(body("function restoreOwnLastEdgeTreatment")).toContain("return withPaintCarried(shape, restoreShapeBeforeEdgeTreatment(shape, entry));");
    expect(body("function withPaintCarried")).toContain("return madeToKeep(() => withPaintSince(source, target));");
    expect(body("async function restoreEdgeTreatmentInShape")).toContain("shape: withPaintCarried(shape, carryPreservedShapeMetadata(shape, canonicalizeShape(carryShapePivot(shape, {");
  });
});
