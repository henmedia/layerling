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

describe("audit gp48-08: MCP bridge poll handoff across project switch", () => {
  it("defers the next poll after open_project and open_backup so the outgoing mount does not steal follow-up commands", () => {
    const bridge = sliceBridgeBlock();
    const submitIdx = bridge.indexOf("submitResult(command.id, true, data);");
    expect(submitIdx).toBeGreaterThan(-1);
    const guardWindow = bridge.slice(Math.max(0, submitIdx - 400), submitIdx + 40);
    expect(guardWindow).toContain('command.action === "open_project"');
    expect(guardWindow).toContain('command.action === "open_backup"');
    expect(guardWindow).toContain("retry = true;");
  });

  it("defers the initial poll in startBridge via pollRetryTimer so a synchronous unmount-remount cancels it cleanly", () => {
    const bridge = sliceBridgeBlock();
    const hbTimerIdx = bridge.indexOf("const heartbeatTimer = window.setInterval(");
    expect(hbTimerIdx).toBeGreaterThan(-1);
    const startupWindow = bridge.slice(Math.max(0, hbTimerIdx - 450), hbTimerIdx);
    expect(startupWindow).toMatch(/heartbeat\(\);[\s\S]*?pollRetryTimer = window\.setTimeout\([\s\S]*?void poll\(\);[\s\S]*?,\s*0\);/);
    expect(startupWindow).not.toMatch(/heartbeat\(\);\s*void poll\(\);/);
  });
});
