// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { importedShapeFromSvgWithReport } from "@/lib/svgImport";

const FIXTURE = path.resolve(process.cwd(), "tests/fixtures/traced-picture-584.svg");

describe("audit gp11-03: SVG ExtrudeGeometry fallback with duplicate identical holes", () => {
  it("does not hang when an SVG repeats a multi-hole path verbatim", () => {
    const original = fs.readFileSync(FIXTURE, "utf8");
    const match = original.match(/<path[\s\S]*?\/>/);
    expect(match).toBeTruthy();
    const repeated = `<svg xmlns="http://www.w3.org/2000/svg" width="384mm" height="341mm" viewBox="0 0 384 341">\n${Array(4).fill(match![0]).join("\n")}\n</svg>`;

    const t0 = performance.now();
    const result = importedShapeFromSvgWithReport("repeated.svg", repeated);
    const elapsed = performance.now() - t0;

    expect(result.shape.importedMesh?.positions.length ?? 0).toBeGreaterThan(0);
    // Old code hung >9 s in Earcut on 4x coincident holes before failing solid validation; skipping finishes in <1 s.
    expect(elapsed).toBeLessThan(2000);
  });

  it("keeps the exact same solid for a normal multi-hole SVG without duplicate holes", () => {
    const original = fs.readFileSync(FIXTURE, "utf8");
    const result = importedShapeFromSvgWithReport("traced-picture-584.svg", original);
    expect(result.shape.importedMesh?.positions.length ?? 0).toBe(1140 * 9);
  });
});
