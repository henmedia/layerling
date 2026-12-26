import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

/*
 * Hidden dot-prefixed design files are unlisted and refused by name; on Windows they must
 * remain unreachable under the 8.3 short names NTFS assigns to them, while genuine names
 * containing "~" stay usable.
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
let otherDesign: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-52-short-")));
  design = new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Secret", createdAt: 1, modifiedAt: 1, shapes: [], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
  otherDesign = new Uint8Array(await exportLylProject({ projectId: "p2", projectName: "Replacement", createdAt: 2, modifiedAt: 2, shapes: [], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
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
  currentRevision?: string;
  projects?: Array<{ fileName: string; revision: string }>;
  project?: { fileName: string; revision: string };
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

    const fileRevision = async (filePath: string) => {
      const stat = await fs.stat(filePath);
      const micros = server === "store.php" ? Math.floor(stat.mtimeMs / 1000) * 1_000_000 : Math.round(stat.mtimeMs * 1000);
      return `${stat.size.toString(16)}-${micros.toString(16)}`;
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

    it("refuses hidden dot-prefixed design files under their Windows 8.3 short names while keeping genuine tilde names working", async () => {
      const secretPath = path.join(store, ".secret.lyl");
      const legacySecretPath = path.join(store, ".hidden.skf");
      await fs.writeFile(secretPath, design);
      await fs.writeFile(legacySecretPath, design);
      await fs.writeFile(path.join(store, "Part~1.lyl"), design);
      await fs.writeFile(path.join(store, "~draft.lyl"), design);
      await fs.mkdir(path.join(store, "Target"));

      const hasShortAlias = process.platform === "win32"
        && await fs.realpath(path.join(store, "SECRET~1.LYL")).then((real) => path.basename(real) === ".secret.lyl", () => false);
      const expectedShortStatus = hasShortAlias ? 400 : 404;

      const listed = await ask("GET", {});
      expect(listed.projects?.map((entry) => entry.fileName).sort()).toEqual(["Part~1.lyl", "~draft.lyl"]);
      expect((await ask("GET", { fileName: ".secret.lyl" })).status).toBe(400);

      const secretRev = await fileRevision(secretPath);
      const legacyRev = await fileRevision(legacySecretPath);

      expect((await ask("GET", { fileName: "SECRET~1.LYL" })).status).toBe(expectedShortStatus);
      expect((await ask("GET", { fileName: "SECRET~1.LYL", thumbnail: "1" })).status).toBe(expectedShortStatus);
      expect((await ask("POST", { fileName: "SECRET~1.LYL", copyTo: "Stolen" }, undefined, secretRev)).status).toBe(expectedShortStatus);
      expect((await ask("POST", { fileName: "SECRET~1.LYL", renameFileTo: "Exposed" }, undefined, secretRev)).status).toBe(expectedShortStatus);
      expect((await ask("POST", { fileName: "SECRET~1.LYL", moveTo: "Target" }, undefined, secretRev)).status).toBe(expectedShortStatus);
      expect((await ask("DELETE", { fileName: "SECRET~1.LYL" }, undefined, secretRev)).status).toBe(expectedShortStatus);

      if (hasShortAlias) {
        const saveNoMatch = await ask("POST", { fileName: "SECRET~1.LYL" }, otherDesign);
        expect([saveNoMatch.status, saveNoMatch.currentRevision]).toEqual([400, undefined]);
        const saveWithMatch = await ask("POST", { fileName: "SECRET~1.LYL" }, otherDesign, secretRev);
        expect(saveWithMatch.status).toBe(400);
        const saveLegacy = await ask("POST", { fileName: "HIDDEN~1.SKF" }, otherDesign, legacyRev);
        expect(saveLegacy.status).toBe(400);
        const hiddenExportPath = path.join(store, ".secret.stl");
        await fs.writeFile(hiddenExportPath, "solid keep");
        expect((await ask("POST", { exportFile: "SECRET~1.stl", overwrite: "1" }, new TextEncoder().encode("solid replaced"))).status).toBe(409);
        expect(await fs.readFile(hiddenExportPath, "utf8")).toBe("solid keep");
      }

      // The hidden files stayed untouched and nothing was copied, renamed or moved out of them.
      expect(Buffer.compare(await fs.readFile(secretPath), design)).toBe(0);
      expect(Buffer.compare(await fs.readFile(legacySecretPath), design)).toBe(0);
      expect(await fs.readdir(path.join(store, "Target"))).toEqual([]);

      // Genuine names with "~" stay reachable for every operation; missing tilde names stay 404.
      expect((await ask("GET", { fileName: "Missing~1.lyl" })).status).toBe(404);
      const partGet = await ask("GET", { fileName: "Part~1.lyl" });
      expect(partGet.status).toBe(200);
      const partRev = await fileRevision(path.join(store, "Part~1.lyl"));
      const copied = await ask("POST", { fileName: "Part~1.lyl", copyTo: "Copy~2" }, undefined, partRev);
      expect([copied.status, copied.project?.fileName]).toEqual([201, "Copy~2.lyl"]);
      const renamed = await ask("POST", { fileName: "Copy~2.lyl", renameFileTo: "Moved~3" }, undefined, copied.project!.revision);
      expect([renamed.status, renamed.project?.fileName]).toEqual([200, "Moved~3.lyl"]);
      const moved = await ask("POST", { fileName: "Moved~3.lyl", moveTo: "Target" }, undefined, renamed.project!.revision);
      expect(moved.status).toBe(200);
      const draftRev = await fileRevision(path.join(store, "~draft.lyl"));
      expect((await ask("DELETE", { fileName: "~draft.lyl" }, undefined, draftRev)).status).toBe(200);
    });
  });
}
