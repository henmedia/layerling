import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

/*
 * Parity checks for the Node shared-projects route and store.php from gp35-52.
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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-52-")));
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

type Answer = {
  status: number;
  error?: string;
  path?: string;
  projects?: Array<{ fileName: string; revision: string }>;
  project?: { fileName: string; revision: string; path?: string };
  file?: { fileName: string };
};

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const ask = async (method: "GET" | "POST" | "DELETE", query: Record<string, string>, body?: Uint8Array<ArrayBuffer>, revision?: string): Promise<Answer> => {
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

    it("keeps an existing folder ending in a dot and a wide space reachable beside its trimmed neighbour", async () => {
      const legacy = "DotNbsp.\u00A0";
      await fs.mkdir(path.join(store, legacy));
      await fs.writeFile(path.join(store, legacy, "Keep.lyl"), design);
      await fs.mkdir(path.join(store, "DotNbsp"));
      await fs.writeFile(path.join(store, "DotNbsp", "Other.lyl"), design);

      const listed = await ask("GET", { path: legacy });
      expect([listed.status, listed.path, listed.projects?.map((entry) => entry.fileName)]).toEqual([200, legacy, ["Keep.lyl"]]);

      const child = await ask("POST", { path: legacy, folder: "Child" });
      expect([child.status, child.path]).toEqual([201, `${legacy}/Child`]);
      expect(await fs.readdir(path.join(store, "DotNbsp"))).toEqual(["Other.lyl"]);

      const saved = await ask("POST", { path: legacy, fileName: "Added" }, design);
      expect([saved.status, saved.project?.path, saved.project?.fileName]).toEqual([201, legacy, "Added.lyl"]);
      expect(await fs.readdir(path.join(store, "DotNbsp"))).toEqual(["Other.lyl"]);

      const renamed = await ask("POST", { path: legacy, renameTo: "Renamed" });
      expect([renamed.status, renamed.path]).toEqual([200, "Renamed"]);
      expect(await fs.readdir(path.join(store, "DotNbsp"))).toEqual(["Other.lyl"]);

      const removable = "Trail.\u00A0";
      await fs.mkdir(path.join(store, removable));
      await fs.mkdir(path.join(store, "Trail"));
      await fs.writeFile(path.join(store, "Trail", "Stay.lyl"), design);
      expect((await ask("DELETE", { path: removable, deleteFolder: "1" })).status).toBe(200);
      expect(await fs.readdir(path.join(store, "Trail"))).toEqual(["Stay.lyl"]);

      // Trailing dots without a real folder of that name still never match a neighbour, even with a leading wide space.
      await fs.mkdir(path.join(store, "\u00A0Lead"));
      for (const missing of ["DotNbsp.", "DotNbsp..", "\u00A0Lead..", "\u00A0DotNbsp.."]) {
        expect([missing, (await ask("GET", { path: missing })).status]).toEqual([missing, 404]);
      }
      if (process.platform === "win32") {
        // Adding under a trailing-dot backup name still lands in its on-disk folder.
        expect((await ask("POST", { path: "DotNbsp..", folder: "FromBackup" })).path).toBe("DotNbsp/FromBackup");
      }
    });
  });
}
