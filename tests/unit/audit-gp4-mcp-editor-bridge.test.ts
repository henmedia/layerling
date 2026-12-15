import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(
  path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
  "utf8",
);

function sliceBridgeBlock() {
  const start = editorSource.indexOf("const startBridge = () => {");
  const end = editorSource.indexOf("if (localDevelopment) {", start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("audit gp4-mcp: LayerlingEditor MCP bridge lifecycle", () => {
  it("aborts polling and clears retry timer on pagehide, and does not poll while pageHidden", () => {
    const bridge = sliceBridgeBlock();
    expect(bridge).toMatch(/const leave = \(\) => \{[\s\S]*?pageHidden = true;[\s\S]*?pollAbortController\?\.abort\(\);[\s\S]*?type: "leave"/);
    expect(bridge).toContain("if (polling || stopped || pageHidden) return;");
    expect(bridge).toContain("if (!stopped && !pageHidden)");
  });

  it("resumes polling along with heartbeat when returning from bfcache (pageshow)", () => {
    const bridge = sliceBridgeBlock();
    expect(bridge).toMatch(/const comeBack = \(\) => \{\s*if \(!pageHidden\) return;\s*pageHidden = false;\s*heartbeat\(\);\s*void poll\(\);\s*\};/);
  });

  it("sends leave on effect cleanup when pagehide has not already sent it", () => {
    const bridge = sliceBridgeBlock();
    expect(bridge).toMatch(/stopBridge = \(\) => \{[\s\S]*?if \(!pageHidden\) leave\(\);\s*\};/);
  });
});
