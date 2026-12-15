import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("audit gp4-11: sketch_from_section checks viewed shapes across awaits", () => {
  it("fingerprints viewedShapes() before sectionSketchAt and re-checks after both awaits", () => {
    const start = editorSource.indexOf('if (command.action === "sketch_from_section") {');
    const end = editorSource.indexOf('if (command.action === "export_drawing") {', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const section = editorSource.slice(start, end);

    const fingerprintPos = section.indexOf("const sourceFingerprint = projectShapesFingerprint(viewedShapes());");
    const firstAwaitPos = section.indexOf("await sectionSketchAt(");
    const secondAwaitPos = section.indexOf("await cadShapeFromSketchProfile(");
    expect(fingerprintPos).toBeGreaterThan(-1);
    expect(firstAwaitPos).toBeGreaterThan(fingerprintPos);
    expect(secondAwaitPos).toBeGreaterThan(firstAwaitPos);

    expect(section).toContain("projectShapesFingerprint(viewedShapes()) === sourceFingerprint");
    const firstGuardPos = section.indexOf("if (!sceneUnchanged())", firstAwaitPos);
    const secondGuardPos = section.indexOf("if (!sceneUnchanged())", secondAwaitPos);
    expect(firstGuardPos).toBeGreaterThan(firstAwaitPos);
    expect(firstGuardPos).toBeLessThan(secondAwaitPos);
    expect(secondGuardPos).toBeGreaterThan(secondAwaitPos);
  });
});
