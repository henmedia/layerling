import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";

/*
 * Audit gp35-88: renameFolder must check the requested name's length before trimming trailing dots on Windows,
 * matching createFolder in both route.ts and store.php.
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

beforeAll(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-88-rename-")));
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

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const ask = async (query: Record<string, string>): Promise<{ status: number; path?: string }> => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams(query)}`;
      const response = server === "store.php" ? await fetch(url, { method: "POST", headers }) : await POST(new Request(url, { method: "POST", headers }));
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

    it("refuses renaming a folder to a name longer than 80 characters before trimming trailing dots", async () => {
      expect((await ask({ folder: "Source" })).status).toBe(201);
      // 81 characters (80 'a' + 1 trailing dot): rejected just like createFolder.
      expect((await ask({ path: "Source", renameTo: `${"a".repeat(80)}.` })).status).toBe(400);
      // Valid 80-character rename still succeeds.
      expect((await ask({ path: "Source", renameTo: "a".repeat(80) })).status).toBe(200);
    });
  });
}
