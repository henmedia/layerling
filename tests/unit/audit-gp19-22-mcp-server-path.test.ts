import { spawn } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { describe, expect, it } from "vitest";

describe("audit gp19-22: layerling_export_mesh rejects non-string or blank path", () => {
  it("returns an error without calling the editor when path is 123 or whitespace", async () => {
    const asked: unknown[] = [];
    const bridge = http.createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => { body += chunk; });
      request.on("end", () => {
        if (request.method === "POST") asked.push(JSON.parse(body));
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(request.method === "POST"
          ? { ok: true, data: { fileName: "x.stl", base64: Buffer.from("stl").toString("base64") } }
          : { ok: true, editors: [{ editorNumber: 1, editorId: "a", connected: true }] }));
      });
    });
    await new Promise<void>((done) => bridge.listen(0, "127.0.0.1", done));
    const server = spawn(process.execPath, [resolve("scripts/layerling-mcp-server.mjs")], {
      env: { ...process.env, LAYERLING_URL: `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`, LAYERLING_MCP_OPEN_EDITOR: "0" },
      stdio: ["pipe", "pipe", "ignore"],
    });
    try {
      const lines = createInterface({ input: server.stdout });
      const call = (id: number, args: object) => new Promise<string>((done) => {
        const onLine = (line: string) => {
          if (line.includes(`"id":${id}`)) {
            lines.off("line", onLine);
            done(line);
          }
        };
        lines.on("line", onLine);
        server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "layerling_export_mesh", arguments: args } })}\n`);
      });

      const rNum = JSON.parse(await call(1, { path: 123 }));
      expect(rNum.result?.isError).toBe(true);
      expect(rNum.result?.content?.[0]?.text).toMatch(/path/i);

      const rBlank = JSON.parse(await call(2, { path: "   " }));
      expect(rBlank.result?.isError).toBe(true);
      expect(rBlank.result?.content?.[0]?.text).toMatch(/path/i);

      expect(asked).toHaveLength(0);
    } finally {
      server.kill();
      bridge.close();
    }
  }, 15_000);
});
