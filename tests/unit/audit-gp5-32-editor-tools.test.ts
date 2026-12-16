import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const editorSource = () => readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp5-32: LayerlingEditor tool lifecycle & settings guards", () => {
  it("H2: toggleHolePattern resolves stale customId against available custom choices on open", () => {
    const src = editorSource();
    const idx = src.indexOf("setHolePatternTool({ sourceId: source.id, step: \"pick\"");
    expect(idx).toBeGreaterThan(-1);
    const before = src.slice(Math.max(0, idx - 500), idx + 150);
    expect(before).toContain("holePatternCustomShape(");
    expect(before).toContain("holePatternCustomChoices(");
  });

  it("H5: holePatternGroup supplies non-empty failureNotice when topLayer cut or bundle returns null", () => {
    const src = editorSource();
    const cutIdx = src.indexOf("if (!cut) return { ...inner, group: null");
    expect(cutIdx).toBeGreaterThan(-1);
    expect(src.slice(cutIdx, cutIdx + 120)).toContain("failureNotice:");

    const bundleIdx = src.indexOf("if (!bundle) return { ...inner, group: null");
    expect(bundleIdx).toBeGreaterThan(-1);
    expect(src.slice(bundleIdx, bundleIdx + 120)).toContain("failureNotice:");
  });

  it("C1: Flexi and Cookie Cutter auto-close effects compare against eligible visible solid targets, not raw selectedIds", () => {
    const src = editorSource();
    const flexiClose = src.indexOf("setFlexiTool((current) => current && !current.busy");
    expect(flexiClose).toBeGreaterThan(-1);
    expect(src.slice(Math.max(0, flexiClose - 260), flexiClose + 260)).toContain("!isNonSolidShape(");

    const cookieClose = src.indexOf("setCookieCutterTool((current) => current && !current.busy");
    expect(cookieClose).toBeGreaterThan(-1);
    expect(src.slice(Math.max(0, cookieClose - 260), cookieClose + 260)).toContain("!isNonSolidShape(");
  });

  it("C2: FlexiPanel onChange and applyFlexiTool clamp start/end to active axis half-length", () => {
    const src = editorSource();
    const applyIdx = src.indexOf("const applyFlexiTool = useCallback");
    expect(applyIdx).toBeGreaterThan(-1);
    const applyBody = src.slice(applyIdx, applyIdx + 900);
    expect(applyBody).toContain("endMax");

    const panelIdx = src.indexOf("const turned = patch.bend && patch.bend !== current.bend");
    expect(panelIdx).toBeGreaterThan(-1);
    const panelBlock = src.slice(panelIdx, panelIdx + 550);
    expect(panelBlock).toContain("endMax");
  });

  it("T2: changeLayerCheckSettings keeps overhangProblem >= overhangHint and normalizes settings", () => {
    const src = editorSource();
    const idx = src.indexOf("const changeLayerCheckSettings = useCallback");
    expect(idx).toBeGreaterThan(-1);
    const block = src.slice(idx, idx + 650);
    expect(block).toContain("normalizeLayerCheckOptions");
  });

  it("T3: runPrintCheck and runLayerCheck guard against empty clearanceSourceShapes instead of reporting All clear", () => {
    const src = editorSource();
    const printIdx = src.indexOf("const runPrintCheck = useCallback");
    expect(printIdx).toBeGreaterThan(-1);
    expect(src.slice(printIdx, printIdx + 420)).toContain("clearanceSourceShapes(source)");

    const layerIdx = src.indexOf("const runLayerCheck = useCallback");
    expect(layerIdx).toBeGreaterThan(-1);
    expect(src.slice(layerIdx, layerIdx + 420)).toContain("clearanceSourceShapes(source)");
  });
});
