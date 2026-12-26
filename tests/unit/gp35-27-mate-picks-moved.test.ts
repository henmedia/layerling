import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { matePicksMoved } from "@/lib/mateFaces";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

const at = { x: 0, y: 0, z: 0 };
const face = (shapeId: string) => ({ shapeId, normal: { x: 0, y: 1, z: 0 }, point: at });
const spot = (shapeId: string | null) => ({ shapeId, point: at });
const none = { sourceId: "a", source: null, target: null, sourcePoint: null, targetPoint: null, pivot: null };
const now = (prints: Record<string, string>) => (id: string) => prints[id] ?? null;

describe("spots picked for Align faces go when their body moves (gp35-27)", () => {
  it("sees a moved source, a moved target and a moved first point", () => {
    const faces = { ...none, source: face("a"), target: face("b"), prints: { a: "1", b: "1" } };
    expect(matePicksMoved(faces, now({ a: "1", b: "1" }))).toBe(false);
    expect(matePicksMoved(faces, now({ a: "2", b: "1" }))).toBe(true);
    expect(matePicksMoved(faces, now({ a: "1", b: "2" }))).toBe(true);
    const points = { ...none, sourcePoint: spot("a"), targetPoint: spot("b"), prints: { a: "1", b: "1" } };
    expect(matePicksMoved(points, now({ a: "2", b: "1" }))).toBe(true);
    // The second pair turns about the point that landed, which lies on the body.
    expect(matePicksMoved({ ...none, pivot: at, prints: { a: "1" } }, now({ a: "2" }))).toBe(true);
  });

  it("asks only for the bodies whose spots are still kept", () => {
    expect(matePicksMoved({ ...none, prints: { a: "1", b: "1" } }, now({ a: "2", b: "2" }))).toBe(false);
    expect(matePicksMoved({ ...none, source: face("a"), prints: { a: "1", b: "1" } }, now({ a: "1", b: "2" }))).toBe(false);
    // A reference point lies on no body; a body that is gone closes the tool elsewhere.
    expect(matePicksMoved({ ...none, sourcePoint: spot(null), prints: {} }, now({}))).toBe(false);
    expect(matePicksMoved({ ...none, source: face("a"), prints: { a: "1" } }, now({}))).toBe(false);
  });

  it("is asked when the design changes, and every pick and pair brings its body's print", () => {
    const effect = between("const [stencilBridgePreview, setStencilBridgePreview]", "const stencilBridgePreviewRunRef");
    expect(effect).toContain("matePicksMoved(mateTool,");
    expect(effect).toMatch(/pair: 1, pivot: null, axisPoint: null, prints: undefined/);
    // Point to point asks for a corner or an edge, not for a face.
    expect(effect).toContain('t(mateTool.mode === "point" ? "status.matePointMissedSource" : "status.mateStart")');
    expect(between("const pickMateFace = useCallback", "const pickMatePoint = useCallback").match(/prints: matePrints\(/g)).toHaveLength(2);
    expect(between("const pickMatePoint = useCallback", "const applyMateFaces = useCallback").match(/prints: matePrints\(/g)).toHaveLength(2);
    // The first and the second pair move the body themselves: its print is taken again after that.
    const apply = between("const applyMateFaces = useCallback", "// The tool belongs to the body it was started for.");
    for (const pair of ["pair: 2", "pair: 3"]) {
      const next = apply.indexOf(pair);
      expect(apply.slice(apply.lastIndexOf("setMateTool(", next), next)).toContain("prints: matePrints({}, sourceId)");
      expect(apply.lastIndexOf("commitShapes(", next)).toBeGreaterThan(-1);
    }
  });
});
