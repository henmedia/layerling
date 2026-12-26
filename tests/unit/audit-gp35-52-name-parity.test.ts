import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

/*
 * File and folder name parity between the Node route and store.php for trailing newlines
 * (PCRE end-of-string without /D) and over-length trailing-dot folder names.
 */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

let base = "";
let previous: string | undefined;
let php: ChildProcess | null = null;
let phpAddress = "";
let design: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-52-names-")));
  design = new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Inside", createdAt: 1, modifiedAt: 1, shapes: [], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
  if (!hasPhp) return;
  await fs.mkdir(path.join(base, "php"));
  copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(base, "php", "store.php"));
  const port = await new Promise<number>((resolve) => {
    const probe = net.createServer().listen(0, "127.0.0.1", () => {
      const { port: free } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(free));
    });
  });
  const env = { ...process.env };
  delete env[SHARED_PROJECTS_ENV];
  const program = execFileSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  php = spawn(program, ["-S", `127.0.0.1:${port}`, "-t", path.join(base, "php")], { env, stdio: "ignore" });
  phpAddress = `http://127.0.0.1:${port}/store.php`;
  for (let attempt = 0; attempt < 100 && !(await fetch(phpAddress).catch(() => null)); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 50));
});

afterAll(async () => {
  php?.kill();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
});

type Answer = { status: number; path?: string; project?: { fileName: string }; file?: { fileName: string } };

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const ask = async (query: Record<string, string>, body?: Uint8Array<ArrayBuffer>): Promise<Answer> => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams(query)}`;
      const response = server === "store.php" ? await fetch(url, { method: "POST", headers, body }) : await POST(new Request(url, { method: "POST", headers, body }));
      const json = response.headers.get("content-type")?.includes("json") ? await response.json() as object : (await response.arrayBuffer(), {});
      return { status: response.status, ...json };
    };

    beforeEach(async () => {
      store = path.join(base, "php", "store");
      if (server === "the Node route") {
        store = path.join(base, "node");
        process.env[SHARED_PROJECTS_ENV] = store;
      }
      await fs.rm(store, { recursive: true, force: true });
      await fs.mkdir(store);
    });

    it("does not treat an extension before a trailing newline as the file ending", async () => {
      const savedLyl = await ask({ fileName: "Box.lyl\n" }, design);
      expect([savedLyl.status, savedLyl.project?.fileName]).toEqual([201, "Box.lyl_.lyl"]);

      const savedSkf = await ask({ fileName: "Box.skf\n" }, design);
      expect([savedSkf.status, savedSkf.project?.fileName]).toEqual([201, "Box.skf_.lyl"]);

      const stl = new TextEncoder().encode("solid x\nendsolid x\n");
      expect((await ask({ exportFile: "Box.stl\n" }, stl)).status).toBe(400);
      expect((await ask({ exportFile: "Box.stl" }, stl)).status).toBe(201);
    });

    it("refuses a new folder name longer than 80 characters before trimming trailing dots", async () => {
      expect((await ask({ folder: `a${".".repeat(80)}` })).status).toBe(400);
      // Shorter trailing-dot folder names stay accepted as before.
      const shortDot = await ask({ folder: "Parts.." });
      expect([shortDot.status, shortDot.path]).toEqual([201, process.platform === "win32" ? "Parts" : "Parts.."]);
    });
  });
}
