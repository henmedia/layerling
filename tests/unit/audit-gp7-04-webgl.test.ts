import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function hasTryBeforeWebGLRenderer(relativePath: string) {
  const source = readFileSync(resolve(process.cwd(), relativePath), "utf8");
  const idx = source.indexOf("new THREE.WebGLRenderer(");
  expect(idx).toBeGreaterThan(-1);
  const before = source.slice(Math.max(0, idx - 120), idx);
  return before.includes("try");
}

describe("Audit gp7-04: secondary WebGLRenderer context creation fault handling", () => {
  it("SketchRevolvePreview catches WebGLRenderer creation failure", () => {
    expect(hasTryBeforeWebGLRenderer("apps/web/src/components/SketchRevolvePreview.tsx")).toBe(true);
  });

  it("MeshSimplifyPanel catches WebGLRenderer creation failure", () => {
    expect(hasTryBeforeWebGLRenderer("apps/web/src/components/workplane/MeshSimplifyPanel.tsx")).toBe(true);
  });

  it("SecondViewWindow catches WebGLRenderer creation failure", () => {
    expect(hasTryBeforeWebGLRenderer("apps/web/src/components/workplane/SecondViewWindow.tsx")).toBe(true);
  });
});
