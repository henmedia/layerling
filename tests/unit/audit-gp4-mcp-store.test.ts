import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/layerling-mcp/route";
import {
  LAYERLING_MCP_BUSY_STALE_MS,
  LAYERLING_MCP_LONG_POLL_TIMEOUT_MS,
  LAYERLING_MCP_STALE_MS,
  type LayerlingMcpCommandResult,
} from "@/lib/layerlingMcpProtocol";
import {
  completeLayerlingMcpCommand,
  dispatchLayerlingMcpCommand,
  leaveLayerlingMcpEditor,
  listLayerlingMcpEditors,
  registerLayerlingMcpEditor,
  waitForLayerlingMcpCommand,
} from "@/lib/layerlingMcpStore";

const editor = (editorId: string, editorNumber: number) => ({
  editorId,
  editorNumber,
  projectId: "p",
  projectName: "Test",
  url: "http://127.0.0.1:3000/?editor=1",
  focused: false,
  shapeCount: 1,
  selectedCount: 0,
  notice: "Ready",
  lastError: null,
});

async function busyEditor() {
  registerLayerlingMcpEditor(editor("busy", 1));
  const state: { result: LayerlingMcpCommandResult | null } = { result: null };
  void dispatchLayerlingMcpCommand({ editorNumber: 1, action: "hollow_object", timeoutMs: 780_000 }).then((result) => {
    state.result = result;
  });
  const command = await waitForLayerlingMcpCommand("busy", { timeoutMs: 25_000 });
  return { state, commandId: command!.id };
}

describe("audit gp4-mcp: store prune timer and leave poll waiter handling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-15T10:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    delete globalThis.__layerlingMcpStore;
  });

  it("prunes a leaving busy editor after STALE_MS with no other bridge traffic", async () => {
    const { state } = await busyEditor();
    expect(leaveLayerlingMcpEditor("busy")).toBe(true);

    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS);
    expect(state.result).toBeNull();

    // No listLayerlingMcpEditors(), no other editor heartbeat, no new dispatch.
    await vi.advanceTimersByTimeAsync(1);
    expect(state.result).toMatchObject({ ok: false, error: "Layerling editor 1 is no longer open" });
  });

  it("prunes a silently crashed busy editor after BUSY_STALE_MS with no other bridge traffic", async () => {
    const { state } = await busyEditor();

    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_BUSY_STALE_MS);
    expect(state.result).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(state.result).toMatchObject({ ok: false, error: "Layerling editor 1 is no longer open" });
  });

  it("settles an active poll waiter on leave without refreshing lastSeen so a reload queues incoming commands", async () => {
    registerLayerlingMcpEditor(editor("reloading", 1));
    const oldPoll = waitForLayerlingMcpCommand("reloading", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS });

    await vi.advanceTimersByTimeAsync(5_000);
    expect(leaveLayerlingMcpEditor("reloading")).toBe(true);
    // The leaving page's long-poll resolves to null right away instead of swallowing the next command.
    await expect(oldPoll).resolves.toBeNull();

    // A command dispatched while the page is reloading is queued, not handed to the dying poll.
    const resultPromise = dispatchLayerlingMcpCommand({ editorNumber: 1, action: "get_scene", timeoutMs: 30_000 });
    await vi.advanceTimersByTimeAsync(2_000);

    // Reloaded page reconnects and picks up the queued command.
    registerLayerlingMcpEditor(editor("reloading", 1));
    const delivered = await waitForLayerlingMcpCommand("reloading", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS });
    expect(delivered?.action).toBe("get_scene");
    expect(completeLayerlingMcpCommand("reloading", { commandId: delivered!.id, ok: true, data: { ok: 1 } })).toBe(true);
    await expect(resultPromise).resolves.toMatchObject({ ok: true, data: { ok: 1 } });
  });

  it("does not refresh lastSeen when settling a leaving editor's poll waiter", async () => {
    registerLayerlingMcpEditor(editor("closing", 1));
    const oldPoll = waitForLayerlingMcpCommand("closing", { timeoutMs: LAYERLING_MCP_LONG_POLL_TIMEOUT_MS });

    await vi.advanceTimersByTimeAsync(10_000);
    expect(leaveLayerlingMcpEditor("closing")).toBe(true);
    await expect(oldPoll).resolves.toBeNull();

    // Only 5 s + 1 ms remain of the original 15 s since lastSeen (10 s already elapsed).
    await vi.advanceTimersByTimeAsync(LAYERLING_MCP_STALE_MS - 10_000 + 1);
    expect(listLayerlingMcpEditors()).toEqual([]);
  });
});

describe("audit gp4-mcp: remote access control for leave", () => {
  const savedEnv = { ...process.env };

  beforeEach(() => {
    process.env.LAYERLING_MCP_REMOTE = "true";
    process.env.LAYERLING_MCP_TOKEN = "0123456789abcdef0123456789abcdef";
  });

  afterEach(() => {
    process.env = { ...savedEnv };
    delete globalThis.__layerlingMcpStore;
  });

  it("accepts same-origin editor leave and bearer-token leave, rejects cross-site and bare requests", async () => {
    registerLayerlingMcpEditor(editor("r1", 1));

    const crossSite = await POST(new Request("http://nas.local:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        host: "nas.local:3000",
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
      body: JSON.stringify({ type: "leave", editorId: "r1" }),
    }));
    expect(crossSite.status).toBe(403);

    const bare = await POST(new Request("http://nas.local:3000/api/layerling-mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json", host: "nas.local:3000" },
      body: JSON.stringify({ type: "leave", editorId: "r1" }),
    }));
    expect(bare.status).toBe(403);

    const sameOrigin = await POST(new Request("http://nas.local:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        host: "nas.local:3000",
        origin: "http://nas.local:3000",
        "sec-fetch-site": "same-origin",
      },
      body: JSON.stringify({ type: "leave", editorId: "r1" }),
    }));
    expect(sameOrigin.status).toBe(200);
    expect(await sameOrigin.json()).toEqual({ ok: true });

    const withToken = await POST(new Request("http://nas.local:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        host: "nas.local:3000",
        authorization: `Bearer ${process.env.LAYERLING_MCP_TOKEN}`,
      },
      body: JSON.stringify({ type: "leave", editorId: "r1" }),
    }));
    expect(withToken.status).toBe(200);
    expect(await withToken.json()).toEqual({ ok: true });
  });
});
