import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(src: string, startAnchor: string, endAnchor: string): string {
  const start = src.indexOf(startAnchor);
  expect(start, `Missing start anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = src.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `Missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return src.slice(start, end);
}

describe("Audit gp23-04: GP22-04 starters guard busy panels and align stencil bridges with punch", () => {
  it("refuses starting punch, lay flat, mate faces, hole pattern, face tool, and stencil bridges while a conflicting panel is busy", () => {
    const src = editorSource();

    const startPunch = sliceBetween(src, "const startPunchTool = useCallback(", "const applyPunchTool = useCallback(");
    for (const busy of ["cutOutTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "shellTool?.busy", "deleteFaceTool?.busy"]) {
      expect(startPunch).toContain(busy);
    }

    const layFlat = sliceBetween(src, "const toggleLayFlat = useCallback(", "const layFlatOnFace = useCallback(");
    for (const busy of ["punchTool?.busy", "cutOutTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "shellTool?.busy", "deleteFaceTool?.busy"]) {
      expect(layFlat).toContain(busy);
    }

    const mate = sliceBetween(src, "const toggleMateFaces = useCallback(", "const pickMateFace = useCallback(");
    for (const busy of ["punchTool?.busy", "cutOutTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "shellTool?.busy", "deleteFaceTool?.busy"]) {
      expect(mate).toContain(busy);
    }
    expect(mate).not.toContain("setCableTool(null)");

    const holePattern = sliceBetween(src, "const toggleHolePattern = useCallback(", "const pickHolePatternFace = useCallback(");
    for (const busy of ["lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "cutOutTool?.busy", "punchTool?.busy"]) {
      expect(holePattern).toContain(busy);
    }
    expect(holePattern).not.toContain("setCableTool(null)");

    const face = sliceBetween(src, "const toggleFaceTool = useCallback(", "const pickFaceToolFace = useCallback(");
    for (const busy of ["lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "cutOutTool?.busy", "punchTool?.busy"]) {
      expect(face).toContain(busy);
    }
    expect(face).not.toContain("setCableTool(null)");

    const stencil = sliceBetween(src, "const toggleStencilBridges = useCallback(", "const changeStencilBridgeSettings = useCallback(");
    for (const busy of ["lidTool?.busy", "moldTool?.busy", "cookieCutterTool?.busy", "adapterTool?.busy", "cableTool?.busy", "flexiTool?.busy", "jigsawTool?.busy", "cutOutTool?.busy", "punchTool?.busy"]) {
      expect(stencil).toContain(busy);
    }
    // Idle punchTool must be closed by toggleStencilBridges (matching lid/mold/cutOut), not refused unconditionally.
    expect(stencil).not.toContain("simplifyToolId || punchTool)");
  });
});
