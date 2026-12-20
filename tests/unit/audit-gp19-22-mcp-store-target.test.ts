import { describe, expect, it } from "vitest";
import {
  dispatchLayerlingMcpCommand,
  leaveLayerlingMcpEditor,
  registerLayerlingMcpEditor,
} from "@/lib/layerlingMcpStore";

describe("audit gp19-22: layerlingMcpStore mismatched editorId/editorNumber", () => {
  it("refuses mismatched or nonexistent editorId even when editorNumber matches an open editor", async () => {
    const id1 = "gp19-22-store-tab-1";
    const id2 = "gp19-22-store-tab-2";
    const num1 = 81921;
    const num2 = 81922;
    registerLayerlingMcpEditor({
      editorId: id1,
      editorNumber: num1,
      projectId: "p1",
      projectName: "Tab 1",
      url: "http://127.0.0.1:3092/?editor=1&t=1",
      focused: true,
      shapeCount: 0,
      selectedCount: 0,
      notice: "",
      lastError: null,
    });
    registerLayerlingMcpEditor({
      editorId: id2,
      editorNumber: num2,
      projectId: "p2",
      projectName: "Tab 2",
      url: "http://127.0.0.1:3092/?editor=1&t=2",
      focused: false,
      shapeCount: 0,
      selectedCount: 0,
      notice: "",
      lastError: null,
    });

    try {
      const mismatched = await dispatchLayerlingMcpCommand({
        editorId: id2,
        editorNumber: num1,
        action: "get_scene",
        timeoutMs: 1000,
      });
      expect(mismatched.ok).toBe(false);
      expect(mismatched.error).toMatch(/do not match/i);

      const unknownId = await dispatchLayerlingMcpCommand({
        editorId: "gp19-22-missing-id",
        editorNumber: num1,
        action: "get_scene",
        timeoutMs: 1000,
      });
      expect(unknownId.ok).toBe(false);
      expect(unknownId.error).toMatch(/do not match|No matching|No open/i);
    } finally {
      leaveLayerlingMcpEditor(id1);
      leaveLayerlingMcpEditor(id2);
    }
  });
});
