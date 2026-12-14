import { afterEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/layerling-mcp/route";
import { isLocalHostname, isLocalRequest } from "@/lib/layerlingMcpLocalRequest";

describe("audit gp2-03: local MCP Host header and .localhost validation", () => {
  afterEach(() => {
    delete globalThis.__layerlingMcpStore;
  });

  it("recognizes standard loopback hosts and RFC 6761 *.localhost subdomains", () => {
    for (const host of ["localhost", "LOCALHOST", "127.0.0.1", "::1", "[::1]", "app.localhost", "dev.layerling.localhost"]) {
      expect(isLocalHostname(host), host).toBe(true);
    }
    for (const host of ["", ".localhost", "evil-localhost", "localhost.evil.com", "192.168.1.50", "evil.com"]) {
      expect(isLocalHostname(host), host).toBe(false);
    }
  });

  it("blocks DNS-rebinding GET requests where Next sets request.url to localhost but Host is non-local", async () => {
    const reboundGet = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "GET",
      headers: {
        host: "evil.com:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(isLocalRequest(reboundGet)).toBe(false);
    const response = await GET(reboundGet);
    expect(response.status).toBe(403);
  });

  it("blocks non-browser LAN POST requests when dev server binds 0.0.0.0 and Host is a LAN IP", async () => {
    const lanPost = new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: {
        host: "192.168.1.50:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ type: "command", action: "get_scene" }),
    });
    expect(isLocalRequest(lanPost)).toBe(false);
    const response = await POST(lanPost);
    expect(response.status).toBe(403);
  });

  it("blocks forged X-Forwarded-Host or mismatched Host ports", () => {
    expect(
      isLocalRequest(
        new Request("http://localhost:3000/api/layerling-mcp", {
          headers: { host: "localhost:3000", "x-forwarded-host": "evil.com:3000" },
        }),
      ),
    ).toBe(false);
    expect(
      isLocalRequest(
        new Request("http://localhost:3000/api/layerling-mcp", {
          headers: { host: "localhost:4000" },
        }),
      ),
    ).toBe(false);
    expect(
      isLocalRequest(
        new Request("http://localhost:3000/api/layerling-mcp", {
          headers: { host: "user@localhost:3000" },
        }),
      ),
    ).toBe(false);
  });

  it("accepts loopback variants and *.localhost subdomains on the matching port", () => {
    for (const host of ["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "preview.localhost:3000"]) {
      expect(
        isLocalRequest(
          new Request("http://localhost:3000/api/layerling-mcp", {
            method: "POST",
            headers: {
              host,
              origin: `http://${host}`,
              "sec-fetch-site": "same-origin",
            },
          }),
        ),
        host,
      ).toBe(true);
    }
  });
});
