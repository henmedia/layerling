import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/layerling-mcp/route";
import { listLayerlingMcpEditors } from "@/lib/layerlingMcpStore";

function post(body: unknown) {
  return POST(
    new Request("http://127.0.0.1:3000/api/layerling-mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("audit gp-03: MCP route heartbeat validation", () => {
  afterEach(() => {
    delete globalThis.__layerlingMcpStore;
  });

  it("rejects a heartbeat missing editorId or editorNumber without registering a ghost editor", async () => {
    for (const editor of [{}, { editorId: "", editorNumber: 12345 }, { editorId: "e1" }, { editorId: "e1", editorNumber: "12345" }]) {
      const response = await post({ type: "heartbeat", editor });
      expect(response.status).toBe(400);
      expect(listLayerlingMcpEditors()).toEqual([]);
    }
  });

  it("accepts a valid heartbeat", async () => {
    const response = await post({
      type: "heartbeat",
      editor: {
        editorId: "editor-1",
        editorNumber: 12345,
        projectId: null,
        projectName: "Untitled",
        url: "http://127.0.0.1:3000/?editor=1",
        focused: true,
        shapeCount: 0,
        selectedCount: 0,
        notice: "Ready",
        lastError: null,
      },
    });
    expect(response.status).toBe(200);
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toEqual(["editor-1"]);
  });
});
