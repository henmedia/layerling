import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const viewBarLayoutTs = readFileSync(resolve(root, "apps/web/src/lib/viewBarLayout.ts"), "utf8");
const sketchWorkspaceTsx = readFileSync(resolve(root, "apps/web/src/components/SketchWorkspace.tsx"), "utf8");

describe("Audit gp57-39: Sketch view bar switches to two columns on short viewports", () => {
  it("measures against both .workplane-stage and .sketch-workspace-stage in useViewBarTwoColumns", () => {
    expect(viewBarLayoutTs).toContain(".sketch-workspace-stage");
  });

  it("wires useViewBarTwoColumns to the sketch camera bar in SketchWorkspace", () => {
    expect(sketchWorkspaceTsx).toContain("useViewBarTwoColumns");
    expect(sketchWorkspaceTsx).toMatch(/useViewBarTwoColumns\(\s*cameraBarMove\.panelRef/);
  });
});
