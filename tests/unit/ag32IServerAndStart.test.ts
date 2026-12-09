import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { POST as MCP_POST } from "@/app/api/layerling-mcp/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 32, fork I.
 * 26: a project saved on the server before the rename is an .skf; saving it back sent its revision with the .skf name,
 *     the server looked for the .lyl and refused every save as "no longer exists".
 * 28.1: with remote use on, the MCP bridge read the whole body before it looked at who sent it.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

async function revisionOf(fileName: string) {
  const response = await GET(new Request("http://localhost/api/shared-projects"));
  const projects = (await response.json() as { projects: Array<{ fileName: string; revision: string }> }).projects;
  return projects.find((project) => project.fileName === fileName)?.revision;
}

async function packageBytes() {
  return exportLylProject({
    projectId: "p1",
    projectName: "Box",
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

async function saveBack(fileName: string, revision: string) {
  const form = new FormData();
  form.append("project", new Blob([(await packageBytes()).slice().buffer as ArrayBuffer]), fileName);
  form.append("thumbnail", new Blob([PNG]), `${fileName}.png`);
  const headers = new Headers({ Origin: "http://localhost", "If-Match": `"${revision}"` });
  return POST(new Request(`http://localhost/api/shared-projects?fileName=${encodeURIComponent(fileName)}`, { method: "POST", headers, body: form }));
}

describe("saving an older .skf project back to the server (round 32, 26)", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-ag32-skf-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("replaces the .skf by an .lyl of the same name, its old picture going with it", async () => {
    await fs.writeFile(path.join(root, "Alt.skf"), "old package");
    const revision = (await revisionOf("Alt.skf"))!;
    await fs.mkdir(path.join(root, ".thumbnails"), { recursive: true });
    await fs.writeFile(path.join(root, ".thumbnails", `Alt.skf.${revision}.png`), "old picture");

    const response = await saveBack("Alt.skf", revision);

    expect(response.status).toBe(200);
    const payload = await response.json() as { project: { fileName: string } };
    expect(payload.project.fileName).toBe("Alt.lyl");
    await expect(fs.access(path.join(root, "Alt.skf"))).rejects.toThrow();
    expect((await fs.readFile(path.join(root, "Alt.lyl"))).byteLength).toBeGreaterThan(0);
    const pictures = await fs.readdir(path.join(root, ".thumbnails"));
    expect(pictures.some((name) => name.startsWith("Alt.skf."))).toBe(false);
    expect(pictures.some((name) => name.startsWith("Alt.lyl."))).toBe(true);
  });

  it("refuses a save against another revision of the .skf and leaves it as it is", async () => {
    await fs.writeFile(path.join(root, "Alt.skf"), "old package");

    const response = await saveBack("Alt.skf", "not-the-revision");

    expect(response.status).toBe(409);
    expect(await fs.readFile(path.join(root, "Alt.skf"), "utf8")).toBe("old package");
    await expect(fs.access(path.join(root, "Alt.lyl"))).rejects.toThrow();
  });

  it("does not write over an .lyl of the same name that is another project", async () => {
    await fs.writeFile(path.join(root, "Alt.skf"), "old package");
    await fs.writeFile(path.join(root, "Alt.lyl"), "another project");
    const revision = (await revisionOf("Alt.skf"))!;

    const response = await saveBack("Alt.skf", revision);

    expect(response.status).toBe(409);
    expect(await fs.readFile(path.join(root, "Alt.skf"), "utf8")).toBe("old package");
    expect(await fs.readFile(path.join(root, "Alt.lyl"), "utf8")).toBe("another project");
  });

  it("still refuses a save to an .lyl that is gone", async () => {
    const response = await saveBack("Weg.lyl", "123-456");
    expect(response.status).toBe(409);
  });
});

describe("the MCP bridge with remote use (round 32, 28.1)", () => {
  const saved: Record<string, string | undefined> = {};
  const keys = ["LAYERLING_MCP_REMOTE", "LAYERLING_MCP_TOKEN", "LAYERLING_MCP_ALLOWED_HOSTS"] as const;

  beforeEach(() => {
    for (const key of keys) saved[key] = process.env[key];
    process.env.LAYERLING_MCP_REMOTE = "true";
    process.env.LAYERLING_MCP_TOKEN = "a-token-long-enough-for-the-test";
    delete process.env.LAYERLING_MCP_ALLOWED_HOSTS;
  });

  afterEach(() => {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  /** A body that counts how much of it was read. */
  function countingBody(bytes: number) {
    let read = 0;
    const chunk = new Uint8Array(64 * 1024).fill(32);
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (read >= bytes) {
          controller.close();
          return;
        }
        read += chunk.byteLength;
        controller.enqueue(chunk);
      },
    });
    return { body, read: () => read };
  }

  it("turns away a request with neither the token nor a page of this site before reading its body", async () => {
    const { body, read } = countingBody(8 * 1024 * 1024);
    const request = new Request("http://example.com/api/layerling-mcp", { method: "POST", body, duplex: "half" } as RequestInit);
    const response = await MCP_POST(request);
    expect([401, 403]).toContain(response.status);
    expect(read()).toBeLessThanOrEqual(2 * 64 * 1024);
  });

  it("still answers a client that brings the token", async () => {
    const request = new Request("http://example.com/api/layerling-mcp", {
      method: "POST",
      headers: { Authorization: "Bearer a-token-long-enough-for-the-test", "Content-Type": "application/json" },
      body: JSON.stringify({ type: "command" }),
    });
    const response = await MCP_POST(request);
    expect(response.status).toBe(400);
    expect((await response.json() as { error: string }).error).toBe("Invalid command action.");
  });

  it("refuses a declared body past the limit without reading it", async () => {
    const request = new Request("http://example.com/api/layerling-mcp", {
      method: "POST",
      headers: { Authorization: "Bearer a-token-long-enough-for-the-test", "Content-Length": String(600 * 1024 * 1024) },
      body: "{}",
    });
    const response = await MCP_POST(request);
    expect(response.status).toBe(413);
  });

  it("reads a JSON string body as an invalid request, not as too large", async () => {
    const request = new Request("http://example.com/api/layerling-mcp", {
      method: "POST",
      headers: { Authorization: "Bearer a-token-long-enough-for-the-test" },
      body: JSON.stringify("tooLarge"),
    });
    const response = await MCP_POST(request);
    expect(response.status).toBe(400);
  });
});
