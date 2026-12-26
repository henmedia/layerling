import { describe, expect, it } from "vitest";
import { authorizeRemoteRequest, mcpRemoteSettings } from "@/lib/layerlingMcpRemote";

/*
 * A page of another site can point its own name at a server in the home network and is then, to the browser, a page of
 * that server: it may set X-Forwarded-Host as it likes. The bridge goes by the name such a page cannot have, so that
 * name must be read the same way in both checks.
 */
const settings = mcpRemoteSettings({ LAYERLING_MCP_REMOTE: "true", LAYERLING_MCP_TOKEN: "0123456789abcdef", LAYERLING_MCP_ALLOWED_HOSTS: "cad.example.org, [2001:db8::2]" });
const ask = (origin: string, headers: Record<string, string>) => authorizeRemoteRequest(new Request("http://localhost:3000/api/layerling-mcp", {
  method: "POST",
  headers: { origin, ...headers },
}), "editor", settings);

describe("gp35-08: the host name an editor page of the bridge is opened under", () => {
  it("does not take a name of another site for one of the home network, however it is written", () => {
    for (const forwarded of ["other.example:3000", ":@other.example:3000", "@other.example:3000", "other%2eexample:3000", "other%2Eexample:3000", "other.example:3000/", "other.example:3000#", "nas.local:@other.example:3000", "[::1]@other.example:3000", "other.example:3000::", "nas.local", ""]) {
      expect([forwarded, ask("http://other.example:3000", { host: "other.example:3000", "x-forwarded-host": forwarded }).ok]).toEqual([forwarded, false]);
    }
  });

  it("still lets the pages of the server in, under every name it had before", () => {
    for (const host of ["nas.local:3000", "NAS:3000", "my_nas", "192.168.1.20:3000", "[::1]:3000", "[fd00::12]", "[2001:db8::2]:3000", "cad.example.org", "CAD.example.org:8443", "box.home.arpa", "box.localhost:3000"]) {
      expect([host, ask(`http://${host.toLowerCase()}`, { host })]).toEqual([host, { ok: true }]);
      expect([host, ask(`http://${host.toLowerCase()}`, { host: "layerling:3000", "x-forwarded-host": `${host}, inner:3000` })]).toEqual([host, { ok: true }]);
    }
    expect(ask("https://cad.example.org", { host: "layerling:3000", "x-forwarded-host": "cad.example.org:443" }).ok).toBe(true);
  });
});
