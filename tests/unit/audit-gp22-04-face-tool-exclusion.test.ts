import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp22-04: face-tool mutual exclusion in LayerlingEditor", () => {
  it("closes punchTool when conflicting editor tools or pick modes open", () => {
    const src = editorSource();
    const startIdx = src.indexOf("const startPunchTool = useCallback");
    expect(startIdx).toBeGreaterThan(-1);
    const endIdx = src.indexOf("const applyPunchTool = useCallback", startIdx);
    expect(endIdx).toBeGreaterThan(startIdx);
    const startBlock = src.slice(startIdx, endIdx);
    expect(startBlock).toContain("setLayFlatPickMode(false)");
    expect(startBlock).toContain("setMirrorMode(false)");
    expect(startBlock).toContain("setPivotPickMode(false)");
    expect(startBlock).toContain("setArrayTool(null)");

    const effectIdx = src.indexOf("setPunchTool((current) => current && !current.busy");
    expect(effectIdx).toBeGreaterThan(-1);
    const effectBlock = src.slice(effectIdx - 120, effectIdx + 900);
    for (const tool of ["layFlatPickMode", "arrayTool", "mirrorMode", "pivotPickMode", "splitSession", "cutOutTool", "lidTool", "moldTool"]) {
      expect(effectBlock).toContain(tool);
    }
  });

  it("closes layFlatPickMode when another tool panel or pick mode opens", () => {
    const src = editorSource();
    const startIdx = src.indexOf("const toggleLayFlat = useCallback");
    expect(startIdx).toBeGreaterThan(-1);
    const afterLayFlatIdx = src.indexOf("const layFlatOnFace = useCallback", startIdx);
    expect(afterLayFlatIdx).toBeGreaterThan(startIdx);
    const startBlock = src.slice(startIdx, afterLayFlatIdx);
    expect(startBlock).toContain("setMateTool(null)");
    expect(startBlock).toContain("setPunchTool(");

    const effectEndIdx = src.indexOf("const toggleMateFaces = useCallback", afterLayFlatIdx);
    expect(effectEndIdx).toBeGreaterThan(afterLayFlatIdx);
    const effectBlock = src.slice(afterLayFlatIdx, effectEndIdx);
    expect(effectBlock).toContain("if (!layFlatPickMode) return;");
    for (const tool of ["mateTool", "arrayTool", "shellTool", "lidTool", "moldTool", "cableTool", "cookieCutterTool", "adapterTool", "splitSession", "punchTool"]) {
      expect(effectBlock).toContain(tool);
    }
  });

  it("closes mateTool when another tool panel or pick mode opens", () => {
    const src = editorSource();
    const effectIdx = src.indexOf("// The tool belongs to the body it was started for.\n  useEffect(() => {\n    if (!mateTool) return;");
    expect(effectIdx).toBeGreaterThan(-1);
    const effectBlock = src.slice(effectIdx, effectIdx + 1100);
    for (const tool of ["layFlatPickMode", "arrayTool", "shellTool", "lidTool", "moldTool", "cookieCutterTool", "adapterTool", "mirrorMode", "pivotPickMode", "splitSession", "holePatternTool", "faceTool", "stencilBridgeTool"]) {
      expect(effectBlock).toContain(tool);
    }
  });

  it("closes holePatternTool, faceTool, and stencilBridgeTool when lid, mold, cookieCutter, or cable panels open", () => {
    const src = editorSource();

    const hpIdx = src.indexOf("if (!holePatternTool) return;");
    expect(hpIdx).toBeGreaterThan(-1);
    const hpBlock = src.slice(hpIdx, hpIdx + 900);
    for (const tool of ["lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool"]) {
      expect(hpBlock).toContain(tool);
    }

    const ftIdx = src.indexOf("if (!faceTool) return;");
    expect(ftIdx).toBeGreaterThan(-1);
    const ftBlock = src.slice(ftIdx, ftIdx + 900);
    for (const tool of ["lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool", "punchTool"]) {
      expect(ftBlock).toContain(tool);
    }

    const sbIdx = src.indexOf("if (!stencilBridgeTool) return;");
    expect(sbIdx).toBeGreaterThan(-1);
    const sbBlock = src.slice(sbIdx, sbIdx + 950);
    for (const tool of ["lidTool", "moldTool", "cookieCutterTool", "adapterTool", "cableTool", "flexiTool", "jigsawTool", "cutOutTool"]) {
      expect(sbBlock).toContain(tool);
    }
  });
});
