import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/layerling-mcp/route";
import { LAYERLING_MCP_BUSY_STALE_MS, LAYERLING_MCP_STALE_MS, type LayerlingMcpCommandResult } from "@/lib/layerlingMcpProtocol";
import {
  completeLayerlingMcpCommand,
  dispatchLayerlingMcpCommand,
  leaveLayerlingMcpEditor,
  listLayerlingMcpEditors,
  registerLayerlingMcpEditor,
  waitForLayerlingMcpCommand,
} from "@/lib/layerlingMcpStore";

/*
 * An editor that works on a command does not poll, and a hidden tab's heartbeat comes about once a minute. Any other
 * traffic on the bridge took it for closed after 15 s and answered its command with "no longer open", although the
 * editor finished it. A tab that is really closed says so and is still noticed after 15 s.
 */

const editor = (editorId: string, editorNumber: number) => ({
  editorId, editorNumber, projectId: "p", projectName: "Test", url: "http://127.0.0.1:3000/?editor=1",
  focused: false, shapeCount: 1, selectedCount: 0, notice: "Ready", lastError: null,
});
const listed = () => listLayerlingMcpEditors().map((entry) => entry.editorId);

/** An editor that has picked up a hollow and works on it. */
async function busyEditor() {
  registerLayerlingMcpEditor(editor("busy", 1));
  const state: { result: LayerlingMcpCommandResult | null } = { result: null };
  void dispatchLayerlingMcpCommand({ editorNumber: 1, action: "hollow_object", timeoutMs: 780_000 }).then((result) => { state.result = result; });
  const command = await waitForLayerlingMcpCommand("busy", { timeoutMs: 25_000 });
  return { state, commandId: command!.id };
}

describe("an editor busy with an MCP command", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.__layerlingMcpStore;
  });

  it("is kept through other tabs' heartbeats, lists and commands while its own heartbeats come once a minute", async () => {
    const { state, commandId } = await busyEditor();
    for (let second = 5; second <= 200; second += 5) {
      await vi.advanceTimersByTimeAsync(5_000);
      registerLayerlingMcpEditor(editor("other", 2));
      if (second % 60 === 0) registerLayerlingMcpEditor(editor("busy", 1));
      expect(listed()).toEqual(["busy", "other"]);
    }
    expect(state.result).toBeNull();
    expect(completeLayerlingMcpCommand("busy", { commandId, ok: true, data: 1 })).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(state.result).toMatchObject({ ok: true, data: 1 });
  });

  it("is noticed after the usual time when its page said it is going", async () => {
    const { state } = await busyEditor();
    expect(leaveLayerlingMcpEditor("busy")).toBe(true);
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 1);
    expect(listed()).toEqual([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(state.result).toMatchObject({ ok: false, error: "Layerling editor 1 is no longer open" });
  });

  it("is given up in the end when it fell silent without a word", async () => {
    const { state } = await busyEditor();
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_BUSY_STALE_MS);
    expect(listed()).toEqual(["busy"]);
    await vi.advanceTimersByTimeAsync(1);
    expect(listed()).toEqual([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(state.result?.ok).toBe(false);
  });

  it("has the usual time again once the command is done", async () => {
    const { commandId } = await busyEditor();
    completeLayerlingMcpCommand("busy", { commandId, ok: true });
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS + 1);
    expect(listed()).toEqual([]);
  });

  it("keeps its place through a reload, and its patience afterwards", async () => {
    await busyEditor();
    leaveLayerlingMcpEditor("busy");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(listed()).toEqual(["busy"]);
    registerLayerlingMcpEditor(editor("busy", 1));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(listed()).toEqual(["busy"]);
  });

  it("does not know an editor that was never there", () => {
    expect(leaveLayerlingMcpEditor("nobody")).toBe(false);
  });
});

describe("the leave message", () => {
  afterEach(() => { delete globalThis.__layerlingMcpStore; });
  const post = (body: unknown) => POST(new Request("http://127.0.0.1:3000/api/layerling-mcp", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));

  it("reaches the store through the route", async () => {
    registerLayerlingMcpEditor(editor("e1", 1));
    const response = await post({ type: "leave", editorId: "e1" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect((await post({ type: "leave" })).status).toBe(400);
  });

  it("is sent by a closing page, which sends no heartbeat after it", () => {
    const source = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain('window.addEventListener("pagehide", leave);');
    expect(source).toMatch(/type: "leave", editorId: identity\.editorId \}\),\s+keepalive: true/);
    expect(source).toContain("if (pageHidden) return;");
  });
});
