import { describe, expect, it } from "vitest";
import { authorizeRemoteRequest, mcpRemoteSettings } from "@/lib/layerlingMcpRemote";

/*
 * Allowed host names for the MCP bridge are read the same way as incoming host headers,
 * so internationalised domain names match whether the browser or proxy sends Unicode or punycode.
 */
const settings = mcpRemoteSettings({
  LAYERLING_MCP_REMOTE: "true",
  LAYERLING_MCP_TOKEN: "0123456789abcdef",
  LAYERLING_MCP_ALLOWED_HOSTS: "büro.example.org, Werkstatt.Example.org:8443, [2001:db8::2]",
});

const ask = (origin: string, headers: Record<string, string>) => authorizeRemoteRequest(new Request("http://localhost:3000/api/layerling-mcp", {
  method: "POST",
  headers: { origin, ...headers },
}), "editor", settings);

describe("gp35-52: internationalised host names in LAYERLING_MCP_ALLOWED_HOSTS", () => {
  it("normalizes Unicode host entries the same way as incoming headers", () => {
    expect(settings.allowedHosts).toEqual(["xn--bro-hoa.example.org", "werkstatt.example.org", "2001:db8::2"]);
    expect(mcpRemoteSettings({ LAYERLING_MCP_ALLOWED_HOSTS: "Büro.Example.org:8443, 2001:db8::2" }).allowedHosts).toEqual([
      "xn--bro-hoa.example.org",
      "2001:db8::2",
    ]);
  });

  it("accepts Unicode X-Forwarded-Host and punycode Host for an allowed Unicode domain", () => {
    expect(ask("https://xn--bro-hoa.example.org", { host: "layerling:3000", "x-forwarded-host": "büro.example.org" })).toEqual({ ok: true });
    expect(ask("https://xn--bro-hoa.example.org", { host: "xn--bro-hoa.example.org" })).toEqual({ ok: true });
    expect(ask("https://büro.example.org", { host: "layerling:3000", "x-forwarded-host": "büro.example.org:443" })).toEqual({ ok: true });
    expect(ask("https://xn--bro-hoa.example.org:8443", { host: "layerling:3000", "x-forwarded-host": "BÜRO.example.org:8443" })).toEqual({ ok: true });
    expect(ask("https://werkstatt.example.org", { host: "werkstatt.example.org" })).toEqual({ ok: true });
  });

  it("still refuses unlisted Unicode domains and malformed forwarded hosts", () => {
    expect(ask("https://xn--gerte-ira.example.org", { host: "layerling:3000", "x-forwarded-host": "geräte.example.org" })).toMatchObject({ ok: false, status: 403 });
    expect(ask("https://evil.example", { host: "evil.example", "x-forwarded-host": "büro.example.org:@evil.example" })).toMatchObject({ ok: false, status: 403 });
  });
});
