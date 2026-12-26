import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Thirty-fifth whole-project check, package 56: cancel in-flight icon tag reads when entering Simple Mode, Sketch, or History view. */

const editor = readFileSync(join(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8").replace(/\r\n/g, "\n");

function windowAroundIconClose(anchor: string, direction: "after" | "before", span: number) {
  const pos = editor.indexOf(anchor);
  expect(pos, `anchor not found: ${anchor}`).toBeGreaterThan(-1);
  const close = direction === "after"
    ? editor.indexOf("setIconTagPanelOpen(false);", pos)
    : editor.lastIndexOf("setIconTagPanelOpen(false);", pos);
  expect(close, `setIconTagPanelOpen(false) not found ${direction} ${anchor}`).toBeGreaterThan(-1);
  expect(Math.abs(close - pos), `setIconTagPanelOpen(false) too far ${direction} ${anchor}`).toBeLessThan(span);
  return editor.slice(close - 100, close + 100);
}

describe("Audit gp35-56: icon tag picture read invalidated on mode switch", () => {
  it("increments iconTagReadRunRef when entering Simple Mode, Sketch, and History view", () => {
    expect(windowAroundIconClose("if (!simpleMode) return;", "after", 2000)).toContain("iconTagReadRunRef.current += 1;");
    expect(windowAroundIconClose("setActiveSketchWorkplane(sketchWorkplaneOnActivePlate(", "before", 800)).toContain("iconTagReadRunRef.current += 1;");
    expect(windowAroundIconClose("setHistoryViewIndex(historyIndexRef.current);", "before", 1200)).toContain("iconTagReadRunRef.current += 1;");
  });
});
