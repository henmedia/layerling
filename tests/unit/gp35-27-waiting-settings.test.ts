import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { overWaiting, withAskedFields } from "@/lib/waitingSettings";

const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
/** The source from `first` to the next `last` after it. */
const between = (first: string, last: string) => {
  const start = editor.indexOf(first);
  expect(start, first).toBeGreaterThan(-1);
  const end = editor.indexOf(last, start + first.length);
  expect(end, last).toBeGreaterThan(start);
  return editor.slice(start, end);
};

const committed = { startAngle: 0, sweepAngle: 360, sides: 64 };
const ask = (fields: Partial<typeof committed>) => withAskedFields({ ...committed, ...fields }, fields);

describe("a second setting chosen before the body is built with the first (gp35-27)", () => {
  it("keeps the first one", () => {
    const waiting = { base: JSON.stringify(committed), settings: ask({ startAngle: 90 }) };
    expect(overWaiting(waiting, committed, ask({ sweepAngle: 180 }))).toEqual({ startAngle: 90, sweepAngle: 180, sides: 64 });
    // Put back to what it was: that is asked for as well.
    expect(overWaiting(waiting, committed, ask({ startAngle: 0 }))).toEqual(committed);
  });

  it("takes nothing from what waited for another state of the body, and leaves whole settings alone", () => {
    const waiting = { base: JSON.stringify(committed), settings: ask({ startAngle: 90 }) };
    expect(overWaiting(waiting, { ...committed, sides: 32 }, ask({ sweepAngle: 180 })).startAngle).toBe(0);
    expect(overWaiting(waiting, committed, { ...committed, sweepAngle: 180 }).startAngle).toBe(0);
    expect(overWaiting(undefined, committed, ask({ sweepAngle: 180 }))).toEqual({ ...committed, sweepAngle: 180 });
  });

  it("goes into the line round a sketch field by field", () => {
    type Fill = { points: number[]; silhouette?: true; stroke?: { width: number; align: string; edge?: number } };
    const area: Fill = { points: [1] };
    const base = JSON.stringify(area);
    const outside = withAskedFields<Fill>({ ...area, stroke: { width: 2, align: "outside" } }, { stroke: { align: "outside" } });
    const plate = overWaiting({ base, settings: outside }, area, withAskedFields<Fill>({ ...area, silhouette: true }, { silhouette: true }));
    expect(plate).toEqual({ points: [1], stroke: { width: 2, align: "outside" }, silhouette: true });
    const lined: Fill = { points: [1], stroke: { width: 2, align: "outside", edge: 0.5 } };
    const wide = withAskedFields<Fill>({ ...lined, stroke: { ...lined.stroke!, width: 5 } }, { stroke: { width: 5 } });
    const blunt = withAskedFields<Fill>({ ...lined, stroke: { width: 2, align: "outside" } }, { stroke: { edge: undefined } });
    expect(overWaiting({ base: JSON.stringify(lined), settings: wide }, lined, blunt)).toEqual({ points: [1], stroke: { width: 5, align: "outside" } });
    // Back to the plain area: the line goes, whatever waited.
    const plain = withAskedFields<Fill>({ points: [1] }, { stroke: undefined });
    expect(overWaiting({ base: JSON.stringify(lined), settings: wide }, lined, plain)).toEqual({ points: [1] });
  });

  it("is kept until the body is built, failed or was given up", () => {
    for (const [name, waiting, ends] of [["scheduleRevolveShapeUpdate", "waitingRevolveRef", 6], ["scheduleSketchFillUpdate", "waitingFillRef", 3]] as const) {
      const schedule = between(`const ${name} = useCallback(`, "updateIn(");
      expect(schedule, name).toContain(`${waiting}.current.delete(id)`);
      const whole = between(`const ${name} = useCallback(`, "[commitShapes, re");
      // Given up, laid in or failed: every way out but the ones that try again.
      expect(whole.match(/settled\(\)/g)?.length, name).toBe(ends);
      expect(whole, name).not.toMatch(/rebuiltBodyMayLand\(id, sourceProjectId\)\) return;/);
    }
    const update = between("const updateShape = useCallback(", "const applyPatch =");
    expect(update.match(/overWaiting\(/g)).toHaveLength(2);
    const inspector = readFileSync(path.resolve("apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    expect(inspector).toContain("withAskedFields(normalizeSketchRevolveSettings({ ...settings, ...patch }), patch)");
    expect(inspector).toContain("withAskedFields(next, fields)");
  });
});
