import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

describe("audit gp2-03: MCP server slow-tool default timeouts and blank editorId handling", () => {
  const cleanups: Array<() => Promise<void> | void> = [];

  afterEach(async () => {
    while (cleanups.length) {
      await cleanups.pop()?.();
    }
  });

  it("dispatches slow CAD, section, drawing and file-import tools with realistic default timeouts and trims blank editorId", async () => {
    const dispatched: Array<Record<string, unknown>> = [];
    const bridge = createServer((req, res) => {
      if (req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ editors: [{ editorId: "ed-1", editorNumber: 42424 }] }));
        return;
      }
      let raw = "";
      req.on("data", (chunk) => {
        raw += chunk;
      });
      req.on("end", () => {
        const body = JSON.parse(raw) as Record<string, unknown>;
        dispatched.push(body);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, data: { action: body.action } }));
      });
    });

    await new Promise<void>((resolveListen) => bridge.listen(0, "127.0.0.1", () => resolveListen()));
    cleanups.push(() => new Promise<void>((resolveClose) => bridge.close(() => resolveClose())));
    const address = bridge.address();
    if (!address || typeof address === "string") throw new Error("Expected TCP address");

    const child = spawn(process.execPath, [resolve(__dirname, "../../scripts/layerling-mcp-server.mjs")], {
      env: {
        ...process.env,
        LAYERLING_URL: `http://127.0.0.1:${address.port}`,
        LAYERLING_MCP_OPEN_EDITOR: "0",
      },
      stdio: ["pipe", "pipe", "pipe"],
    });
    cleanups.push(() => {
      child.kill();
    });

    const pending = new Map<number, (msg: Record<string, unknown>) => void>();
    let stdoutBuf = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdoutBuf += chunk;
      const lines = stdoutBuf.split(/\r?\n/);
      stdoutBuf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const parsed = JSON.parse(line) as Record<string, unknown>;
        if (typeof parsed.id === "number") {
          pending.get(parsed.id)?.(parsed);
          pending.delete(parsed.id);
        }
      }
    });

    let nextId = 1;
    const callTool = (name: string, args: Record<string, unknown> = {}) =>
      new Promise<Record<string, unknown>>((resolveCall) => {
        const id = nextId++;
        pending.set(id, resolveCall);
        child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } })}\n`);
      });

    const expectedTimeouts: Array<[string, string, number]> = [
      ["layerling_import_file", "import_file", 180000],
      ["layerling_export_drawing", "export_drawing", 120000],
      ["layerling_export_section_svg", "export_section_svg", 60000],
      ["layerling_sketch_from_section", "sketch_from_section", 60000],
      ["layerling_sketch_from_face", "sketch_from_face", 60000],
      ["layerling_sketch_from_outline", "sketch_from_outline", 60000],
      ["layerling_separate_parts", "separate_parts", 60000],
      ["layerling_wrap_around_cylinder", "wrap_around_cylinder", 120000],
      ["layerling_take_rotation_as_zero", "take_rotation_as_zero", 45000],
    ];

    for (const [toolName, expectedAction, expectedTimeout] of expectedTimeouts) {
      const response = await callTool(toolName, { editorId: "   " });
      expect((response.result as { isError?: boolean })?.isError).toBeUndefined();
      const last = dispatched.at(-1)!;
      expect(last.action).toBe(expectedAction);
      expect(last.timeoutMs).toBe(expectedTimeout);
      // Whitespace-only editorId falls back to discovering the single open editor (42424).
      expect(last.editorNumber).toBe(42424);
      expect(last.editorId).toBeUndefined();
    }
  });
});
