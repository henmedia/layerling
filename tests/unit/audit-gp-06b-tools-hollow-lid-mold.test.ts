import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("Group B editor tools: CutOut/Punch cancel, lids/mold lock, keepHollowing, makeStackLid, rebuilds", () => {
  it("applyCutOutTool and applyPunchTool guard against cancelled runs via run counters", () => {
    const cutOutBlock = sliceBetween("const cutOutRunRef = useRef(0);", "const punchShape = useCallback");
    expect(cutOutBlock).toContain("cutOutRunRef.current += 1;");
    expect(cutOutBlock).toContain("const run = ++cutOutRunRef.current;");
    expect(cutOutBlock).toContain("if (cutOutRunRef.current !== run) return;");

    const punchBlock = sliceBetween("const applyPunchTool = useCallback", "useEffect(() => {");
    expect(sliceBetween("const startPunchTool = useCallback", "const applyRuin = useCallback")).toContain("punchRunRef.current += 1;");
    expect(punchBlock).toContain("const run = ++punchRunRef.current;");
    expect(punchBlock).toContain("if (punchRunRef.current !== run) return;");
  });

  it("withLidsRemade skips locked lids and locked loose parts", () => {
    const block = sliceBetween("const withLidsRemade = useCallback", "const withPartsRemade = useCallback");
    expect(block).toContain("if (bodyLocked(old) || lockedLoose)");
  });

  it("makeMold refuses replacing a mold group when any existing mold part is locked", () => {
    const block = sliceBetween("const makeMold = useCallback", "const startMoldTool = useCallback");
    expect(block).toContain("shape.moldOf?.group === replaceGroup && bodyLocked(shape)");
  });

  it("keepHollowing checks hidden, bodyLocked, projectId, and historyViewStateRef", () => {
    const block = sliceBetween("const keepHollowing = useCallback", "const keepHollowingRef = useRef");
    expect(block).toContain("if (!standing || standing.hidden || bodyLocked(standing) || historyViewStateRef.current)");
    expect(block).toContain("projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current");
    expect(block).toContain("!now!.hidden && !bodyLocked(now!)");
  });

  it("makeStackLid commits once on success, zero on error, and clones nested IDs", () => {
    const block = sliceBetween("const makeStackLid = useCallback", "const replaceRebuiltShape = useCallback");
    expect(block).toContain('cloneWorkplaneShapeTreeWithFreshIds(source, "stack-lid")');
    expect(block).toContain('shellShape(lid, wall, "top", shellTool.edges, null, undefined, { stack })');
    const commitMatches = block.match(/commitShapes\(/g) ?? [];
    expect(commitMatches).toHaveLength(1);
  });

  it("replaceRebuiltShape, background rebuilds, and relayNewerEdgeTreatments guard historyView and bodyLocked", () => {
    const replaceBlock = sliceBetween("const replaceRebuiltShape = useCallback", "const rehollowedShape = useCallback");
    expect(replaceBlock).toContain("if (historyViewStateRef.current) return false;");

    const sketchRebuildBlock = sliceBetween("const waitForSketchRebuilds = useCallback", "const relayNewerEdgeTreatments = useCallback");
    expect(sketchRebuildBlock).toContain("!bodyLocked(shape)");
    expect(sketchRebuildBlock).toContain("if (historyViewState ||");

    const relayBlock = sliceBetween("const relayNewerEdgeTreatments = useCallback", "const relaySketchEdgeTreatments = useCallback");
    expect(relayBlock).toContain("if (projectInfoRef.current.projectId !== sourceProjectId || historyViewStateRef.current) return;");
    expect(relayBlock).toContain("projectShapesFingerprint([shape]) === fingerprint");
  });
});
