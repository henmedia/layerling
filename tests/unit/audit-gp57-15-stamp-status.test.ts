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

describe("Audit gp57-15: stamp status messages for zero pattern height and too-small outlines", () => {
  const makeBlock = sliceBetween(
    readFileSync(editorPath, "utf8"),
    "const makeCookieCutter = useCallback",
    "const storedCookieCutterSettings =",
  );

  it("only reports 'no inner holes' when stampRelief > 0", () => {
    expect(makeBlock).toContain("if (!plan.hasPattern && options.stampRelief > 0)");
  });

  it("only uses the side-by-side stamp status when a stamp plate was actually built", () => {
    expect(makeBlock).toContain("const baseStatus = options.stamp && stampObject");
  });
});
