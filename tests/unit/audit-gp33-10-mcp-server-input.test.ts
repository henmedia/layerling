import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Answer = { id: unknown; result?: { isError?: boolean; content?: { type: string; text?: string }[] }; error?: { code: number } };

/** What the stand-in for layerling answers: to the editor list (GET) and to a command (POST). */
let editorList = "";
let commandAnswer = "";
let bridge: http.Server;
let server: ChildProcessWithoutNullStreams;
const waiting = new Map<unknown, (answer: Answer) => void>();
let nextId = 1;

const send = (text: string) => server.stdin.write(text);
const ask = (method: string, params: object) => new Promise<Answer>((done) => {
  const id = nextId++;
  waiting.set(id, done);
  send(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
});
const call = (name: string, args: object = {}) => ask("tools/call", { name, arguments: args });

beforeAll(async () => {
  bridge = http.createServer((request, response) => {
    request.resume();
    request.on("end", () => response.end(request.method === "POST" ? commandAnswer : editorList));
  });
  await new Promise<void>((done) => bridge.listen(0, "127.0.0.1", done));
  server = spawn(process.execPath, [resolve("scripts/layerling-mcp-server.mjs")], {
    env: { ...process.env, LAYERLING_URL: `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`, LAYERLING_MCP_OPEN_EDITOR: "0" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  createInterface({ input: server.stdout }).on("line", (line) => {
    const answer = JSON.parse(line) as Answer;
    waiting.get(answer.id)?.(answer);
    waiting.delete(answer.id);
  });
});
afterAll(() => {
  server.kill();
  bridge.close();
});

describe("audit gp33-10: the MCP server and what it is sent", () => {
  it("takes in a message of 100 MB without searching all of it again with every piece", async () => {
    const started = performance.now();
    expect(await ask("ping", { file: "A".repeat(100_000_000) })).toMatchObject({ result: {} });
    // It took over a minute when every piece had all of it searched again.
    expect(performance.now() - started).toBeLessThan(8000);
  }, 10_000);

  it("reads lines however the pieces fall, and a last one with Windows line ends", async () => {
    const answers = [101, 102, 103].map((id) => new Promise<Answer>((done) => waiting.set(id, done)));
    const text = [101, 102, 103].map((id) => JSON.stringify({ jsonrpc: "2.0", id, method: "ping", params: { name: "Größe 5 – ünï" } })).join("\r\n");
    const bytes = Buffer.from(`\r\n\n${text}\r\n`, "utf8");
    for (let at = 0; at < bytes.length; at += 7) {
      server.stdin.write(bytes.subarray(at, at + 7));
      if (at % 70 === 0) await new Promise((done) => setTimeout(done, 1));
    }
    expect((await Promise.all(answers)).every((answer) => answer.result)).toBe(true);
  });

  it.each(["<html>another program</html>", "null", '{"editors":null}', "[]"])("says that another program answers at the address: %s", async (answer) => {
    editorList = answer;
    for (const tool of ["layerling_list_editors", "layerling_open_editor", "layerling_read_scene"]) {
      const { result } = await call(tool);
      expect(result?.isError, tool).toBe(true);
      expect(result?.content?.[0]?.text, tool).toMatch(/not layerling.*LAYERLING_URL/i);
    }
  });

  it("answers a command without data with a text all the same", async () => {
    editorList = '{"editors":[{"editorNumber":1}]}';
    commandAnswer = '{"ok":true}';
    const { result } = await call("layerling_read_scene");
    expect(result?.isError).toBeUndefined();
    expect(result?.content).toEqual([{ type: "text", text: "null" }]);
  });
});
