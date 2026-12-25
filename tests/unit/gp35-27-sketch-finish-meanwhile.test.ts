import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sameSketchInput } from "@/lib/sketchEditChange";
import type { SketchProfile } from "@/types/layerling";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

const drawing: SketchProfile = {
  points: [{ id: "a", x: 0, z: 0, mode: "corner" }, { id: "b", x: 10, z: 0, mode: "corner" }],
  segments: [{ id: "s", startId: "a", endId: "b", kind: "line" }],
};
const input = { profile: drawing, operation: "extrude" as const, revolve: { startAngle: 0, sweepAngle: 360, sides: 64, quality: 5 } };

describe("a sketch drawn on while its body is built (gp35-27)", () => {
  it("is told from one left alone", () => {
    expect(sameSketchInput(input, structuredClone(input))).toBe(true);
    expect(sameSketchInput(input, { ...input, profile: { ...drawing, points: [...drawing.points, { id: "c", x: 5, z: 5, mode: "corner" }] } })).toBe(false);
    expect(sameSketchInput(input, { ...input, operation: "sweep" })).toBe(false);
    // An extruded sketch takes nothing from the revolve's settings.
    expect(sameSketchInput(input, { ...input, revolve: { ...input.revolve, startAngle: 90 } })).toBe(true);
    const revolved = { ...input, operation: "revolve" as const };
    expect(sameSketchInput(revolved, { ...revolved, revolve: { ...input.revolve, startAngle: 90 } })).toBe(false);
  });

  it("stays open with what was drawn, and nothing is laid in", () => {
    const finish = between("const finishSketch = useCallback", "const nextShapes = edited ?");
    const taken = finish.indexOf("const builtFrom: SketchInput = {");
    const end = finish.indexOf("} finally {", taken);
    const asked = finish.indexOf("if (!sameSketchInput(builtFrom, sketchInputRef.current))", end);
    expect(taken).toBeGreaterThan(-1);
    expect(taken).toBeLessThan(finish.indexOf("await sketchBodyAsOperation"));
    expect(asked).toBeGreaterThan(end);
    expect(finish.slice(asked, asked + 500)).toMatch(/setNotice\(.*true\);\s+return;/);
  });
});
