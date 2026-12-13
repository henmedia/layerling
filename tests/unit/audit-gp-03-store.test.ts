import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completeLayerlingMcpCommand,
  dispatchLayerlingMcpCommand,
  listLayerlingMcpEditors,
  registerLayerlingMcpEditor,
  waitForLayerlingMcpCommand,
} from "@/lib/layerlingMcpStore";
import { LAYERLING_MCP_LONG_POLL_TIMEOUT_MS, LAYERLING_MCP_STALE_MS } from "@/lib/layerlingMcpProtocol";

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

describe("audit gp-03: MCP store liveness across long-poll and command completion", () => {
  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.__layerlingMcpStore;
  });

  it("keeps a backgrounded editor registered right after a 25s long-poll expires", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));
    registerLayerlingMcpEditor(editor("bg-editor", 12345));

    const poll = waitForLayerlingMcpCommand("bg-editor", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS });
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_LONG_POLL_TIMEOUT_MS);
    expect(await poll).toBeNull();

    // Immediately after the 25s long-poll finishes (before the next poll arrives), the editor must not be pruned.
    await vi.advanceTimersByTimeAsync(50);
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toEqual(["bg-editor"]);

    // After STALE_MS with no new poll or heartbeat, it is pruned.
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 1);
    expect(listLayerlingMcpEditors()).toEqual([]);
  });

  it("still prunes an editor whose long-poll aborted after STALE_MS", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));
    registerLayerlingMcpEditor(editor("closed-editor", 23456));

    const controller = new AbortController();
    const poll = waitForLayerlingMcpCommand("closed-editor", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS, signal: controller.signal });
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 1000);
    controller.abort();
    expect(await poll).toBeNull();

    // Aborted poll did not refresh lastSeen, so the closed tab is pruned immediately.
    expect(listLayerlingMcpEditors()).toEqual([]);
  });

  it("refreshes lastSeen when delivering a command and when completing it", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T10:00:00.000Z"));
    registerLayerlingMcpEditor(editor("busy-editor", 34567));

    const poll = waitForLayerlingMcpCommand("busy-editor", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS });
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 5000);

    const dispatched = dispatchLayerlingMcpCommand({ editorId: "busy-editor", action: "get_scene", timeoutMs: 30_000 });
    const command = await poll;
    expect(command?.action).toBe("get_scene");

    // Editor stays alive right after picking up the command even though 20s passed during long-poll.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toEqual(["busy-editor"]);

    // Completing the command refreshes lastSeen as well.
    expect(completeLayerlingMcpCommand("busy-editor", { commandId: command!.id, ok: true, data: { shapeCount: 1 } })).toBe(true);
    expect((await dispatched).ok).toBe(true);

    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS - 1000);
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toEqual(["busy-editor"]);
  });

  it("ignores NaN timeoutMs instead of firing immediately", async () => {
    vi.useFakeTimers();
    registerLayerlingMcpEditor(editor("nan-editor", 45678));

    let settled = false;
    const dispatched = dispatchLayerlingMcpCommand({ editorId: "nan-editor", action: "get_scene", timeoutMs: Number.NaN });
    void dispatched.then(() => { settled = true; });

    await vi.advanceTimersByTimeAsync(1000);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(15_000);
    expect((await dispatched).ok).toBe(false);
  });
});
