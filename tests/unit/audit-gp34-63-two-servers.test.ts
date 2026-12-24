import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The two servers of the shared designs, asked the same: the Node route here, and store.php in a PHP of its own where
 * one is installed. A design saved under any name must open, be copied, moved, renamed and deleted under the name the
 * answer gives.
 */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
const LONG = "a".repeat(114);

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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp34-63-")));
  design = new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Inside", createdAt: 1, modifiedAt: 1, shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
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
  // The program itself: what `php` names can be a starter whose child would outlive it.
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

type Project = { fileName: string; name: string; revision: string };
type Answer = { status: number; error?: string; project?: Project; projects?: Project[] };

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(`${server}: a name cut right behind a blank`, () => {
    let store = "";
    const ask = async (method: "GET" | "POST" | "DELETE", query: Record<string, string>, { revision, body }: { revision?: string; body?: Uint8Array<ArrayBuffer> } = {}): Promise<Answer> => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin, ...(revision ? { "If-Match": `"${revision}"` } : {}) });
      const url = `${address}?${new URLSearchParams(query)}`;
      const response = server === "store.php" ? await fetch(url, { method, headers, body }) : await { GET, POST, DELETE }[method](new Request(url, { method, headers, body }));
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

    it("opens, is saved again, copied, renamed, moved and deleted under the name it was saved under", async () => {
      const saved = await ask("POST", { fileName: `${LONG} bracket` }, { body: design });
      expect(saved.status).toBe(201);
      const { fileName, revision } = saved.project!;
      expect(fileName).toBe(`${LONG}.lyl`);
      expect((await ask("GET", { fileName })).status).toBe(200);
      const again = await ask("POST", { fileName }, { body: design, revision });
      expect(again.status).toBe(200);
      expect((await ask("POST", { fileName, copyTo: `b${LONG.slice(1)} copy` }, { revision: again.project!.revision })).project?.fileName).toBe(`b${LONG.slice(1)}.lyl`);
      expect((await ask("POST", { folder: "Sub" })).status).toBe(201);
      const moved = await ask("POST", { fileName, moveTo: "Sub" }, { revision: again.project!.revision });
      expect(moved.status).toBe(200);
      const renamed = await ask("POST", { path: "Sub", fileName, renameFileTo: `c${LONG.slice(1)} other` }, { revision: moved.project!.revision });
      expect(renamed.project?.fileName).toBe(`c${LONG.slice(1)}.lyl`);
      expect((await ask("DELETE", { path: "Sub", fileName: renamed.project!.fileName }, { revision: renamed.project!.revision })).status).toBe(200);
    });

    it("opens such a file of 1.212.0 or before, and saves it back in its place", async () => {
      const old = `${LONG} .lyl`;
      await fs.writeFile(path.join(store, old), design);
      const [listed] = (await ask("GET", {})).projects!;
      expect(listed.fileName).toBe(old);
      expect((await ask("GET", { fileName: old })).status).toBe(200);
      const saved = await ask("POST", { fileName: old }, { body: design, revision: listed.revision });
      expect([saved.status, saved.project?.fileName]).toEqual([200, `${LONG}.lyl`]);
      expect((await ask("GET", {})).projects!.map((project) => project.fileName)).toEqual([`${LONG}.lyl`]);
    });

    it("takes no other name for one of those", async () => {
      await fs.writeFile(path.join(store, `${LONG} .lyl`), design);
      await fs.writeFile(path.join(store, `${LONG} bcde`), "no design");
      for (const fileName of [`${LONG} bcde`, `${LONG} `, `${LONG}b .lyl`, `${LONG.slice(1)} .lyl`, `${LONG.slice(1)}  .lyl`, "Box .lyl"]) {
        expect((await ask("GET", { fileName })).status, fileName).toBe(400);
      }
    });
  });
}
