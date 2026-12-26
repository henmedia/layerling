import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = () => readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor: ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor: ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("Audit gp35-16: synchronous mode ref updates on Sketch and History view entry", () => {
  it("sets historyViewStateRef.current synchronously in openHistoryView before render", () => {
    const src = editorSource();
    const body = sliceBetween(src, "const openHistoryView = useCallback(", "openHistoryStepListRef.current =");
    expect(body).toContain("historyViewStateRef.current = historyStateAt(historyRef.current,");
  });

  it("sets sketchActiveRef.current synchronously in beginSketch before render", () => {
    const src = editorSource();
    const body = sliceBetween(src, "const beginSketch = useCallback(", "const beginSketchEdit = useCallback(");
    expect(body).toContain("sketchActiveRef.current = true;");
  });
});
