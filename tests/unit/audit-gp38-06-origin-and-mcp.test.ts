import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as mcpPost } from "@/app/api/layerling-mcp/route";
import { POST as thumbPost } from "@/app/api/project-thumbnail/route";
import { parseHostOrigins } from "@/lib/embedHost";
import { isLocalRequest } from "@/lib/layerlingMcpLocalRequest";
import { authorizeRemoteRequest, mcpRemoteSettings } from "@/lib/layerlingMcpRemote";
import { listLayerlingMcpEditors } from "@/lib/layerlingMcpStore";
import { originMatchesRequest } from "@/lib/sameOrigin";

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function evalStorePhp(phpBody: string): unknown {
  const src = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  return JSON.parse(execFileSync("php", ["-n"], { input: `${src.slice(0, cut)}\n${phpBody}`, encoding: "utf8" }));
}

describe("audit gp38-06: bare http(s) origin and clean host validation", () => {
  const previousRemote = process.env.LAYERLING_MCP_REMOTE;
  const previousToken = process.env.LAYERLING_MCP_TOKEN;

  afterEach(() => {
    if (previousRemote === undefined) delete process.env.LAYERLING_MCP_REMOTE;
    else process.env.LAYERLING_MCP_REMOTE = previousRemote;
    if (previousToken === undefined) delete process.env.LAYERLING_MCP_TOKEN;
    else process.env.LAYERLING_MCP_TOKEN = previousToken;
  });

  it("matches same_origin in store.php and originMatchesRequest in Node on valid, malformed, and fallback headers", () => {
    const cases: Array<{
      label: string;
      expectedNode: boolean;
      expectedPhp: boolean;
      origin?: string;
      host?: string;
      xfh?: string;
      xfp?: string;
      allowed?: string;
    }> = [
      { label: "plain-match", expectedNode: true, expectedPhp: true, origin: "http://localhost:3000", host: "localhost:3000" },
      { label: "default-port-https", expectedNode: true, expectedPhp: true, origin: "https://example.com:443", host: "example.com", xfp: "https" },
      { label: "default-port-http", expectedNode: true, expectedPhp: true, origin: "http://example.com:80", host: "example.com" },
      { label: "ipv6-canonical", expectedNode: true, expectedPhp: true, origin: "http://[::1]:3000", host: "[0:0:0:0:0:0:0:1]:3000" },
      { label: "allowed-bare-host", expectedNode: true, expectedPhp: true, origin: "https://example.com:8443", host: "localhost:3000", allowed: "example.com:8443" },
      // Node accepted a single trailing slash on Origin in 1.215.0 (scripts); store.php stayed strict.
      { label: "origin-trailing-slash", expectedNode: true, expectedPhp: false, origin: "http://localhost:3000/", host: "localhost:3000" },
      { label: "origin-double-slash", expectedNode: false, expectedPhp: false, origin: "http://localhost:3000//", host: "localhost:3000" },
      { label: "origin-path", expectedNode: false, expectedPhp: false, origin: "http://localhost:3000/extra", host: "localhost:3000" },
      { label: "origin-userinfo", expectedNode: false, expectedPhp: false, origin: "http://user:pass@localhost:3000", host: "localhost:3000" },
      { label: "origin-query", expectedNode: false, expectedPhp: false, origin: "http://localhost:3000?a=1", host: "localhost:3000" },
      { label: "origin-empty-query", expectedNode: false, expectedPhp: false, origin: "http://localhost:3000/?", host: "localhost:3000" },
      { label: "origin-hash", expectedNode: false, expectedPhp: false, origin: "http://localhost:3000#a", host: "localhost:3000" },
      { label: "origin-empty-port", expectedNode: false, expectedPhp: false, origin: "http://localhost:", host: "localhost" },
      { label: "origin-empty-port-slash", expectedNode: false, expectedPhp: false, origin: "http://localhost:/", host: "localhost" },
      { label: "xfh-userinfo", expectedNode: false, expectedPhp: false, origin: "http://other.example", host: "localhost:3000", xfh: "u@other.example" },
      { label: "xfh-path", expectedNode: false, expectedPhp: false, origin: "http://other.example", host: "localhost:3000", xfh: "other.example/path" },
      // Empty first entry in X-Forwarded-Host falls back to Host as in 1.215.0.
      { label: "xfh-empty-first", expectedNode: true, expectedPhp: true, origin: "http://localhost:3000", host: "localhost:3000", xfh: ", other.example" },
      // LAYERLING_ALLOWED_ORIGINS still helps when the forwarded/expected host cannot be parsed.
      { label: "allowed-over-xfh-scheme", expectedNode: true, expectedPhp: true, origin: "https://a.example.org", host: "localhost:3000", xfh: "https://a.example.org", allowed: "https://a.example.org" },
      { label: "allowed-over-xfh-path", expectedNode: true, expectedPhp: true, origin: "https://a.example.org", host: "localhost:3000", xfh: "a.example.org/cad", allowed: "https://a.example.org" },
      { label: "allowed-over-host-colon", expectedNode: true, expectedPhp: true, origin: "http://a.example.org", host: "a.example.org:", allowed: "a.example.org" },
      { label: "allowed-over-xfh-empty-bad-host", expectedNode: true, expectedPhp: true, origin: "https://a.example.org", host: "a.example.org:", xfh: ", a.example.org", allowed: "https://a.example.org" },
      { label: "unlisted-with-xfh-scheme", expectedNode: false, expectedPhp: false, origin: "https://a.example.org", host: "localhost:3000", xfh: "https://a.example.org" },
      { label: "unlisted-with-host-colon", expectedNode: false, expectedPhp: false, origin: "http://a.example.org", host: "a.example.org:" },
      { label: "allowed-origin-with-path", expectedNode: false, expectedPhp: false, origin: "https://example.com/extra", host: "localhost:3000", allowed: "https://example.com" },
    ];

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      for (const entry of cases) {
        const headers: Record<string, string> = {};
        if (entry.origin !== undefined) headers.origin = entry.origin;
        if (entry.host !== undefined) headers.host = entry.host;
        if (entry.xfh !== undefined) headers["x-forwarded-host"] = entry.xfh;
        if (entry.xfp !== undefined) headers["x-forwarded-proto"] = entry.xfp;
        const req = new Request("http://localhost:3000/api/shared-projects", { method: "POST", headers });
        const env = entry.allowed ? { LAYERLING_ALLOWED_ORIGINS: entry.allowed } : {};
        expect([entry.label, originMatchesRequest(req, env)]).toEqual([entry.label, entry.expectedNode]);
      }
      // Unreadable host without matching LAYERLING_ALLOWED_ORIGINS still emits the hint warning in Node.
      warn.mockClear();
      const badHostReq = new Request("http://localhost:3000/api/shared-projects", {
        method: "POST",
        headers: { origin: "https://a.example.org", host: "localhost:3000", "x-forwarded-host": "https://a.example.org" },
      });
      expect(originMatchesRequest(badHostReq, {})).toBe(false);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("LAYERLING_ALLOWED_ORIGINS"));
    } finally {
      warn.mockRestore();
    }

    if (!hasPhp) return;
    const phpResults = evalStorePhp(`
      $cases = json_decode(${JSON.stringify(JSON.stringify(cases))}, true);
      $out = [];
      foreach ($cases as $c) {
        $_SERVER = [];
        if (isset($c['origin'])) $_SERVER['HTTP_ORIGIN'] = $c['origin'];
        if (isset($c['host'])) $_SERVER['HTTP_HOST'] = $c['host'];
        if (isset($c['xfh'])) $_SERVER['HTTP_X_FORWARDED_HOST'] = $c['xfh'];
        if (isset($c['xfp'])) $_SERVER['HTTP_X_FORWARDED_PROTO'] = $c['xfp'];
        putenv('LAYERLING_ALLOWED_ORIGINS=' . ($c['allowed'] ?? ''));
        $out[$c['label']] = same_origin();
      }
      echo json_encode($out);
    `) as Record<string, boolean>;

    for (const entry of cases) {
      expect([entry.label, phpResults[entry.label]]).toEqual([entry.label, entry.expectedPhp]);
    }
  });

  it("matches embed_host_origins in store.php and parseHostOrigins in Node on invalid hosts and ports", () => {
    const inputs = [
      "https://class.example.org",
      "https://class.example.org:443/",
      "https://class.example.org:",
      "https://256.256.256.256",
      "https://1.2.3.4.5",
      "https://foo%20bar.example",
      "http://[0:0::1]:80/",
      "http://127.0.0.1:8098/",
    ];
    const expected: Record<string, string[]> = {
      "https://class.example.org": ["https://class.example.org"],
      "https://class.example.org:443/": ["https://class.example.org"],
      "https://class.example.org:": [],
      "https://256.256.256.256": [],
      "https://1.2.3.4.5": [],
      "https://foo%20bar.example": [],
      "http://[0:0::1]:80/": ["http://[::1]"],
      "http://127.0.0.1:8098/": ["http://127.0.0.1:8098"],
    };

    for (const raw of inputs) {
      expect([raw, parseHostOrigins(raw)]).toEqual([raw, expected[raw]]);
    }

    if (!hasPhp) return;
    const phpOut = evalStorePhp(`
      $inputs = json_decode(${JSON.stringify(JSON.stringify(inputs))}, true);
      $out = [];
      foreach ($inputs as $raw) {
        putenv('LAYERLING_EMBED_HOST_ORIGINS=' . $raw);
        $out[$raw] = embed_host_origins();
      }
      echo json_encode($out);
    `) as Record<string, string[]>;

    for (const raw of inputs) {
      expect([raw, phpOut[raw]]).toEqual([raw, expected[raw]]);
    }
  });

  it("rejects malformed Origin and X-Forwarded-Host headers in remote MCP before mutating editor state", async () => {
    const settings = mcpRemoteSettings({
      LAYERLING_MCP_REMOTE: "true",
      LAYERLING_MCP_TOKEN: "0123456789abcdef",
    });

    for (const headers of [
      { host: "nas.local:3000", origin: "http://user:pass@nas.local:3000" },
      { host: "nas.local:3000", origin: "http://nas.local:3000/extra" },
      { host: "nas.local:3000", origin: "http://nas.local:3000//" },
      { host: "nas.local:3000", origin: "http://nas.local:3000?a=1" },
      { host: "nas.local:3000", origin: "http://nas.local:3000/?" },
      { host: "nas.local:3000", origin: "http://nas.local:3000#a" },
      { host: "nas.local:3000", origin: "http://nas.local:/" },
    ]) {
      const req = new Request("http://localhost:3000/api/layerling-mcp", { method: "POST", headers });
      expect(authorizeRemoteRequest(req, "editor", settings)).toMatchObject({ ok: false, status: 403 });
    }

    // Trailing slash on Origin and empty first X-Forwarded-Host (falling back to Host) worked in 1.215.0.
    for (const headers of [
      { host: "nas.local:3000", origin: "http://nas.local:3000/" },
      { host: "nas.local:3000", "x-forwarded-host": ", other.example", origin: "http://nas.local:3000" },
    ]) {
      const req = new Request("http://localhost:3000/api/layerling-mcp", { method: "POST", headers });
      expect(authorizeRemoteRequest(req, "editor", settings)).toEqual({ ok: true });
    }

    process.env.LAYERLING_MCP_REMOTE = "true";
    process.env.LAYERLING_MCP_TOKEN = "0123456789abcdef";
    const beforeIds = new Set(listLayerlingMcpEditors().map((e) => e.editorId));

    const badOriginRes = await mcpPost(new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: { host: "nas.local:3000", origin: "http://nas.local:3000/extra" },
      body: JSON.stringify({ type: "heartbeat", editor: { editorId: "gp38-06-bad-origin", editorNumber: 901 } }),
    }));
    expect(badOriginRes.status).toBe(403);

    const oversizedRes = await mcpPost(new Request("http://localhost:3000/api/layerling-mcp", {
      method: "POST",
      headers: { host: "nas.local:3000", origin: "http://nas.local:3000", "content-length": String(600 * 1024 * 1024) },
      body: JSON.stringify({ type: "heartbeat", editor: { editorId: "gp38-06-oversized", editorNumber: 902 } }),
    }));
    expect(oversizedRes.status).toBe(413);

    const afterIds = listLayerlingMcpEditors().map((e) => e.editorId);
    expect(afterIds.filter((id) => !beforeIds.has(id))).toEqual([]);
  });

  it("rejects non-http(s) and non-bare Origin headers in isLocalRequest and project-thumbnail", async () => {
    for (const origin of [
      "ws://localhost:3000",
      "ftp://localhost:3000",
      "http://user:pass@localhost:3000",
      "http://localhost:3000/extra",
      "http://localhost:3000//",
      "http://localhost:3000?a=1",
      "http://localhost:3000/?",
      "http://localhost:3000#a",
      "http://localhost:/",
    ]) {
      expect(isLocalRequest(new Request("http://localhost:3000/api/layerling-mcp", {
        method: "POST",
        headers: { host: "localhost:3000", origin },
      })), origin).toBe(false);
    }

    for (const origin of ["http://127.0.0.1:3000", "http://localhost:3000/"]) {
      expect(isLocalRequest(new Request("http://localhost:3000/api/layerling-mcp", {
        method: "POST",
        headers: { host: "localhost:3000", origin },
      })), origin).toBe(true);
    }

    const thumbRes = await thumbPost(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: {
        Origin: "https://projects.example.test/extra",
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ projectId: "p1", dataUrl: "data:image/png;base64,AAAA" }),
    }));
    expect(thumbRes.status).toBe(403);
  });
});
