import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completeLayerlingMcpCommand,
  dispatchLayerlingMcpCommand,
  listLayerlingMcpEditors,
  registerLayerlingMcpEditor,
  waitForLayerlingMcpCommand,
} from "@/lib/layerlingMcpStore";
import { LAYERLING_MCP_STALE_MS } from "@/lib/layerlingMcpProtocol";

function editor(editorId: string, editorNumber: number) {
  return {
    editorId,
    editorNumber,
    projectId: "proj-1",
    projectName: "Test",
    url: "http://127.0.0.1:3000/?editor=1",
    focused: false,
    shapeCount: 1,
    selectedCount: 0,
    notice: "Ready",
    lastError: null,
  };
}

describe("audit gp4-03: a late heartbeat does not fail the editor's own running command", () => {
  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.__layerlingMcpStore;
  });

  it("keeps the command pending when its editor's heartbeat comes after STALE_MS", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00.000Z"));
    registerLayerlingMcpEditor(editor("busy-editor", 1));

    let settled: { ok: boolean; error?: string } | null = null;
    const result = dispatchLayerlingMcpCommand({ editorNumber: 1, action: "hollow_object", params: {}, timeoutMs: 60_000 });
    void result.then((value) => {
      settled = value;
    });
    // The editor picks the command up and works on it: no poll waiter meanwhile.
    const command = await waitForLayerlingMcpCommand("busy-editor", { timeoutMs: 25_000 });
    expect(command?.action).toBe("hollow_object");

    // Its heartbeat timer was throttled (hidden tab): the next one comes 20 s later.
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 5_000);
    registerLayerlingMcpEditor(editor("busy-editor", 1));
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBeNull();

    // The editor finishes, and its result reaches the caller.
    expect(completeLayerlingMcpCommand("busy-editor", { commandId: command!.id, ok: true, data: { done: true } })).toBe(true);
    await expect(result).resolves.toMatchObject({ ok: true, data: { done: true } });
  });

  it("still prunes another editor that went stale", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00.000Z"));
    registerLayerlingMcpEditor(editor("gone-editor", 2));
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 1_000);
    registerLayerlingMcpEditor(editor("live-editor", 3));
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toEqual(["live-editor"]);
  });
});
