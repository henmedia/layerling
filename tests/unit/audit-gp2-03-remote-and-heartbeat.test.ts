import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/layerling-mcp/route";
import { authorizeRemoteRequest, mcpRemoteSettings } from "@/lib/layerlingMcpRemote";
import { listLayerlingMcpEditors, registerLayerlingMcpEditor } from "@/lib/layerlingMcpStore";

const TOKEN = "a-long-secret-token-1234";

describe("audit gp2-03: remote Origin default-port normalization and heartbeat privacy", () => {
  const prevRemote = process.env.LAYERLING_MCP_REMOTE;
  const prevToken = process.env.LAYERLING_MCP_TOKEN;

  afterEach(() => {
    delete globalThis.__layerlingMcpStore;
    if (prevRemote === undefined) delete process.env.LAYERLING_MCP_REMOTE;
    else process.env.LAYERLING_MCP_REMOTE = prevRemote;
    if (prevToken === undefined) delete process.env.LAYERLING_MCP_TOKEN;
    else process.env.LAYERLING_MCP_TOKEN = prevToken;
  });

  it("accepts reverse-proxy X-Forwarded-Host / Host with explicit default port (:443 for https, :80 for http)", () => {
    const settings = mcpRemoteSettings({
      LAYERLING_MCP_REMOTE: "true",
      LAYERLING_MCP_TOKEN: TOKEN,
      LAYERLING_MCP_ALLOWED_HOSTS: "layerling.example.com",
    });

    const httpsWith443 = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "x-forwarded-host": "layerling.example.com:443",
        origin: "https://layerling.example.com",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(authorizeRemoteRequest(httpsWith443, "editor", settings)).toEqual({ ok: true });

    const httpWith80 = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        host: "nas.local:80",
        origin: "http://nas.local",
      },
    });
    expect(authorizeRemoteRequest(httpWith80, "editor", settings)).toEqual({ ok: true });
  });

  it("still rejects cross-scheme or non-default port mismatches", () => {
    const settings = mcpRemoteSettings({
      LAYERLING_MCP_REMOTE: "true",
      LAYERLING_MCP_TOKEN: TOKEN,
      LAYERLING_MCP_ALLOWED_HOSTS: "layerling.example.com",
    });

    const wrongSchemePort = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        "x-forwarded-host": "layerling.example.com:443",
        origin: "http://layerling.example.com",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(authorizeRemoteRequest(wrongSchemePort, "editor", settings)).toMatchObject({ ok: false, status: 403 });

    const wrongPort = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        host: "nas.local:3000",
        origin: "http://nas.local:8080",
      },
    });
    expect(authorizeRemoteRequest(wrongPort, "editor", settings)).toMatchObject({ ok: false, status: 403 });
  });

  it("does not leak registered editorId UUIDs or project details in unauthenticated heartbeat responses", async () => {
    process.env.LAYERLING_MCP_REMOTE = "true";
    process.env.LAYERLING_MCP_TOKEN = TOKEN;

    registerLayerlingMcpEditor({
      editorId: "secret-victim-uuid-9999",
      editorNumber: 54321,
      projectId: "proj-secret",
      projectName: "Confidential CAD Project",
      url: "http://192.168.2.11:3000/?editor=1",
      focused: true,
      shapeCount: 12,
      selectedCount: 1,
      notice: "Saved",
      lastError: null,
    });

    const response = await POST(
      new Request("http://localhost:3000/api/layerling-mcp", {
        method: "POST",
        headers: {
          host: "192.168.2.11:3000",
          origin: "http://192.168.2.11:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          type: "heartbeat",
          editor: {
            editorId: "probe-editor-1",
            editorNumber: 11111,
            projectId: null,
            projectName: "Probe",
            url: "http://192.168.2.11:3000/?editor=1",
            focused: false,
            shapeCount: 0,
            selectedCount: 0,
            notice: null,
            lastError: null,
          },
        }),
      }),
    );

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toEqual({ ok: true });
    expect(payload.editors).toBeUndefined();
    expect(listLayerlingMcpEditors().map((entry) => entry.editorId)).toContain("secret-victim-uuid-9999");
  });
});
