import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runMcpAction } from "./helpers/mcpActionHarness";

const SAVED_VIEW_KEYS = ["7", "8", "9", "0"] as const;

const viewportSource = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

describe("audit gp57-08: saved_view validation and no half-state on error", () => {
  it("refuses non-boolean lookOntoWorkplane and frame instead of silently ignoring them", async () => {
    const scope = {
      SAVED_VIEW_KEYS,
      viewedShapes: () => [],
      mcpObjectIds: () => [],
      window: {
        layerlingSavedViews: () => ({ keys: [], startView: false }),
      },
    };
    await expect(runMcpAction("saved_view", { lookOntoWorkplane: "true" }, scope)).rejects.toThrow("lookOntoWorkplane must be true or false");
    await expect(runMcpAction("saved_view", { frame: "true" }, scope)).rejects.toThrow("frame must be true or false");
    await expect(runMcpAction("saved_view", { frame: 1 }, scope)).rejects.toThrow("frame must be true or false");
    await expect(runMcpAction("saved_view", { lookOntoWorkplane: null, frame: null }, scope)).resolves.toMatchObject({ startView: false });
  });

  it("checks empty show slot and frameable objects before saving views or changing startView", () => {
    const start = viewportSource.indexOf("window.layerlingSavedViews = (request = {}) => {");
    const end = viewportSource.indexOf("const views = readSavedViews(", start);
    const block = viewportSource.slice(start, end);
    const showCheck = block.indexOf("request.show !== request.save && !readSavedViews(");
    const frameCheck = block.indexOf("selectionBounds(state, chosen)");
    const firstSave = block.indexOf("saveView(request.save)");
    const firstReset = block.indexOf("resetStartView()");
    expect(showCheck).toBeGreaterThan(-1);
    expect(frameCheck).toBeGreaterThan(-1);
    expect(firstSave).toBeGreaterThan(-1);
    expect(firstReset).toBeGreaterThan(-1);
    expect(showCheck).toBeLessThan(firstSave);
    expect(frameCheck).toBeLessThan(firstSave);
    expect(frameCheck).toBeLessThan(firstReset);
  });
});
