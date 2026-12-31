import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("GP48-47: SVG sketch import refusal notices stay on screen", () => {
  it("passes 'stay' to setNotice for all four SvgSketchImportError branches and fallback", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("if (error instanceof SvgSketchImportError)");
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(start, start + 650);
    expect(block).toContain('setNotice(t("status.sketchSvgTooComplex", { limit: error.limit ?? MAX_SVG_SKETCH_SEGMENTS }), "stay")');
    expect(block).toContain('setNotice(t("error.svgTextOnly"), "stay")');
    expect(block).toContain('setNotice(t("status.sketchSvgEmpty"), "stay")');
    expect(block).toContain('setNotice(t("status.sketchSvgInvalid"), "stay")');
    const noticeCalls = block.match(/setNotice\(/g) ?? [];
    const stayCalls = block.match(/, "stay"\)/g) ?? [];
    expect(noticeCalls.length).toBe(5);
    expect(stayCalls.length).toBe(5);
  });
});
