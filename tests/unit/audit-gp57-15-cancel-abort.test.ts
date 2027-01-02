import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorPath = path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx");

function sliceBetween(source: string, startMarker: string, endMarker: string) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  expect(start, startMarker).toBeGreaterThan(-1);
  expect(end, endMarker).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp57-15: cancelling cookie cutter mid-build aborts worker calls and stops the stamp loop", () => {
  const editor = readFileSync(editorPath, "utf8");

  it("wires toolWorkAbortRef into applyCookieCutterTool and passes its AbortSignal to makeCookieCutter", () => {
    const applyBlock = sliceBetween(editor, "const applyCookieCutterTool = useCallback", "const cookieCutterToolOpen =");
    expect(applyBlock).toContain("const abort = new AbortController()");
    expect(applyBlock).toContain("toolWorkAbortRef.current = abort");
    expect(applyBlock).toContain("abort.signal");
  });

  it("combines the cancel signal with geometryAbortRef, checks cancellation in the stamp plate loop, and disposes the combined signal", () => {
    const makeBlock = sliceBetween(editor, "const makeCookieCutter = useCallback", "const storedCookieCutterSettings =");
    expect(makeBlock).toContain("combineAbortSignals(geometryAbortRef.current?.signal, cancel)");
    expect(makeBlock).toContain("combinedAbort.dispose()");
    const loopBlock = sliceBetween(makeBlock, "for (const platePlan of plan.plates)", "if (builtPlates.length === 1)");
    expect(loopBlock).toContain("if (aborted()) return");
    expect(loopBlock).toContain("buildGroupedShapeOffThread(plateParts, triLimit, abortSignal)");
    expect(loopBlock).toContain("buildGroupedShapeOffThread([knobPart, pegPart], triLimit, abortSignal)");
  });
});
