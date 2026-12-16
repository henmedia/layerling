import { chmodSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error a plain module without types
import { checkTarget, meshExportTarget, writeTarget } from "../../scripts/layerling-mcp-files.mjs";

// A drive without hard links, as FAT and some network shares are, when the flag is set.
const drive = vi.hoisted(() => ({ noLinks: false }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  const link: typeof real.link = (from, to) => drive.noLinks ? Promise.reject(Object.assign(new Error("no links"), { code: "ENOTSUP" })) : real.link(from, to);
  return { ...real, default: { ...real, link }, link };
});

let folder = "";
beforeEach(() => { folder = mkdtempSync(join(tmpdir(), "layerling-export-")); });
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe("where layerling_export_mesh writes", () => {
  it("keeps the ending and the format together", () => {
    const at = (name: string) => resolve(folder, name);
    expect(meshExportTarget(at("part.stl"), undefined)).toEqual({ target: at("part.stl"), format: "stl" });
    expect(meshExportTarget(at("part.3MF"), undefined)).toEqual({ target: at("part.3MF"), format: "3mf" });
    expect(meshExportTarget(at("part.stp"), "STEP")).toEqual({ target: at("part.stp"), format: "step" });
    expect(meshExportTarget(at("part"), "obj").target).toBe(at("part.obj"));
    expect(meshExportTarget(at("part.v2"), undefined).target).toBe(at("part.v2.stl"));
    expect(meshExportTarget(at("notes.txt"), "stl").target).toBe(at("notes.txt.stl"));
    expect(() => meshExportTarget(at("part.3mf"), "stl")).toThrow(/ends in \.3mf but format is stl/);
    expect(() => meshExportTarget(at("part.exe"), "exe")).toThrow(/format must be/);
  });

  it("replaces a file only with overwrite, and leaves nothing beside it", async () => {
    const target = join(folder, "sub", "part.stl");
    expect(await writeTarget(target, Buffer.from("one"), undefined)).toBe(false);
    await expect(checkTarget(target, undefined)).rejects.toThrow(/already exists; pass overwrite: true/);
    await expect(writeTarget(target, Buffer.from("two"), "true")).rejects.toThrow(/already exists/);
    expect(readFileSync(target, "utf8")).toBe("one");
    expect(await writeTarget(target, Buffer.from("two"), true)).toBe(true);
    expect(readFileSync(target, "utf8")).toBe("two");
    expect(readdirSync(join(folder, "sub"))).toEqual(["part.stl"]);
  });

  it.each([false, true])("lets only one of two exports at once have the place (drive without links: %s)", async (noLinks) => {
    drive.noLinks = noLinks;
    const target = join(folder, "part.stl");
    const done = await Promise.allSettled(["one", "two"].map((text) => writeTarget(target, Buffer.from(text), false)));
    drive.noLinks = false;
    expect(done.map((entry) => entry.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(readdirSync(folder)).toEqual(["part.stl"]);
    expect(readFileSync(target, "utf8")).toBe(done[0].status === "fulfilled" ? "one" : "two");
  });

  it("names what is in the way: a file as the folder, a write-protected file, a link to nowhere", async () => {
    writeFileSync(join(folder, "plain"), "x");
    await expect(writeTarget(join(folder, "plain", "part.stl"), Buffer.from("a"), true)).rejects.toThrow(/Could not write/);
    const locked = join(folder, "locked.stl");
    writeFileSync(locked, "old");
    chmodSync(locked, 0o444);
    // Root may write anything.
    if (process.getuid?.() !== 0) await expect(checkTarget(locked, true)).rejects.toThrow(/Could not write/);
    chmodSync(locked, 0o666);
    symlinkSync(join(folder, "nowhere"), join(folder, "lost.stl"), "junction");
    await expect(checkTarget(join(folder, "lost.stl"), false)).rejects.toThrow(/already exists/);
  });

  it.runIf(process.platform === "win32")("leaves no file behind for a name with a colon", async () => {
    await expect(writeTarget(join(folder, "a.txt:b.stl"), Buffer.from("a"), false)).rejects.toThrow(/colon/);
    expect(readdirSync(folder)).toEqual([]);
  });

  it("refuses a folder", async () => {
    mkdirSync(join(folder, "part.stl"));
    await expect(checkTarget(join(folder, "part.stl"), true)).rejects.toThrow(/is a folder/);
  });
});

describe("the MCP server itself", () => {
  it("asks the editor for nothing when the file is there, and writes with overwrite", async () => {
    const asked: Array<{ action?: string; params?: Record<string, unknown> }> = [];
    const bridge = http.createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => { body += chunk; });
      request.on("end", () => {
        if (request.method === "POST") asked.push(JSON.parse(body));
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify(request.method === "POST"
          ? { ok: true, data: { fileName: "x.3mf", base64: Buffer.from("new").toString("base64") } }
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
        lines.on("line", (line) => { if (line.includes(`"id":${id}`)) done(line); });
        server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "layerling_export_mesh", arguments: args } })}\n`);
      });
      const path = join(folder, "part.3mf");
      writeFileSync(path, "old");
      expect(await call(1, { path })).toContain("already exists");
      expect(asked).toHaveLength(0);
      expect(readFileSync(path, "utf8")).toBe("old");
      expect(await call(2, { path, overwrite: true })).toContain("overwritten");
      expect(readFileSync(path, "utf8")).toBe("new");
      expect(JSON.stringify(asked)).toContain('"format":"3mf"');
      expect(JSON.stringify(asked)).not.toContain("overwrite");
    } finally {
      server.kill();
      bridge.close();
    }
  }, 30_000);
});
