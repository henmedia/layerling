import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp11-01: change_edge_treatment reports outward on changed summary", () => {
  it("includes outward: true when the changed edge treatment is outward", () => {
    const editorPath = path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx");
    const source = readFileSync(editorPath, "utf8");
    const start = source.indexOf("const changeEdgeTreatmentForMcp = useCallback");
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(start, start + 5000);
    const changedLine = block.split("\n").find((line) => line.includes("changed: { index, kind: feature.kind,"));
    expect(changedLine).toBeDefined();
    expect(changedLine!.includes("changedFeature?.outward")).toBe(true);
  });
});
