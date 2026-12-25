import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/* The two servers of the shared designs asked the same: the Node route here, store.php in a PHP of its own where one is installed. */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
const windows = process.platform === "win32";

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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-127-")));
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

type Answer = { status: number; error?: string; path?: string; file?: { fileName: string }; project?: { fileName: string; path?: string }; emptyFolders?: string[]; folders?: Array<{ name: string }>; projects?: Array<{ fileName: string }>; allFolders?: string[] };

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const send = async (method: "GET" | "HEAD" | "POST" | "DELETE", query: Record<string, string>, body?: BodyInit) => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams(query)}`;
      if (server === "store.php") return fetch(url, { method, headers, body });
      // Next.js answers HEAD with what GET gives.
      return await { GET, HEAD: GET, POST, DELETE }[method](new Request(url, { method, headers, body }));
    };
    const ask = async (method: "GET" | "POST" | "DELETE", query: Record<string, string>, body?: BodyInit): Promise<Answer> => {
      const response = await send(method, query, body);
      return { status: response.status, ...await response.json() as object };
    };
    const onDisk = async (folder = "") => (await fs.readdir(path.join(store, folder))).filter((name) => !name.startsWith(".")).sort();

    beforeEach(async () => {
      store = server === "store.php" ? path.join(base, "php", "store") : path.join(base, "node");
      await fs.rm(store, { recursive: true, force: true });
      await fs.mkdir(store);
      process.env[SHARED_PROJECTS_ENV] = store;
    });

    it("leaves no blank between the name of an export and its ending", async () => {
      const saved = await ask("POST", { exportFile: `${"a".repeat(114)} tail.stl` }, "solid x\nendsolid x\n");
      expect(saved.status).toBe(201);
      expect(saved.file?.fileName).toBe(`${"a".repeat(114)}.stl`);
      const wide = await ask("POST", { exportFile: `${"b".repeat(113)}\u3000\u3000 tail.stl` }, "solid x\nendsolid x\n");
      expect(wide.file?.fileName).toBe(`${"b".repeat(113)} t.stl`);
      expect((await ask("POST", { exportFile: "plain name.stl" }, "solid x\nendsolid x\n")).file?.fileName).toBe("plain name.stl");
    });

    it("answers a HEAD request as it does a GET, without a body", async () => {
      await fs.writeFile(path.join(store, "Box.lyl"), design);
      for (const query of [{}, { fileName: "Box.lyl" }, { all: "1" }, { embedHost: "1" }, { path: "not there" }] as Array<Record<string, string>>) {
        const asked = await send("GET", query);
        await asked.arrayBuffer();
        const head = await send("HEAD", query);
        expect(head.status, JSON.stringify(query)).toBe(asked.status);
        expect(head.headers.get("etag")).toBe(asked.headers.get("etag"));
        if (server === "store.php") expect((await head.arrayBuffer()).byteLength).toBe(0);
      }
      expect(await onDisk()).toEqual(["Box.lyl"]);
    });

    it("names for a backup every folder that holds no design and no folder", async () => {
      await fs.mkdir(path.join(store, "nothing"));
      await fs.mkdir(path.join(store, "lock"));
      await fs.writeFile(path.join(store, "lock", "Box.lyl.lock"), "token");
      await fs.mkdir(path.join(store, "slicer"));
      await fs.writeFile(path.join(store, "slicer", "Box.stl"), "solid x\nendsolid x\n");
      await fs.mkdir(path.join(store, "outer", "inner"), { recursive: true });
      await fs.mkdir(path.join(store, "design"));
      await fs.writeFile(path.join(store, "design", "Box.lyl"), design);
      expect((await ask("GET", { all: "1" })).emptyFolders).toEqual(["lock", "nothing", "outer/inner", "slicer"]);
    });

    it("renames no folder to the name of one beside it that differs in upper and lower case only", async () => {
      await fs.mkdir(path.join(store, "Kiste"));
      await fs.mkdir(path.join(store, "Other"));
      // The Kelvin sign is a k in lower case, and yet another file name on Windows too.
      expect((await ask("POST", { path: "Other", renameTo: "\u212Aiste" })).status).toBe(409);
      expect((await ask("POST", { path: "Other", renameTo: "KISTE" })).status).toBe(409);
      expect(await onDisk()).toEqual(["Kiste", "Other"]);
    });

    it("makes no folder beside one that differs in upper and lower case only, and names the one that is there", async () => {
      await fs.mkdir(path.join(store, "outer", "Kiste"), { recursive: true });
      // The Kelvin sign is a k in lower case, and yet another file name on Windows too.
      for (const folder of ["\u212Aiste", "KISTE", "Kiste"]) expect(await ask("POST", { path: "outer", folder })).toMatchObject({ status: 409, path: "outer/Kiste" });
      expect(await onDisk("outer")).toEqual(["Kiste"]);
      expect(await ask("POST", { path: "outer", folder: "Kisten" })).toMatchObject({ status: 201, path: "outer/Kisten" });
      // The custom shapes are found by their folder's exact name.
      if (windows) return;
      await fs.mkdir(path.join(store, "custom shapes"));
      expect(await ask("POST", { folder: "Custom shapes" })).toMatchObject({ status: 201, path: "Custom shapes" });
      // Where both are there, each answers for itself.
      expect(await ask("POST", { folder: "Custom shapes" })).toMatchObject({ status: 409, path: "Custom shapes" });
    });

    it("still changes the spelling of a folder's own name", async () => {
      await fs.mkdir(path.join(store, "box"));
      expect(await ask("POST", { path: "box", renameTo: "Box" })).toMatchObject({ status: 200, path: "Box" });
      expect(await onDisk()).toEqual(["Box"]);
      await fs.mkdir(path.join(store, "Kiste"));
      expect(await ask("POST", { path: "Kiste", renameTo: "\u212Aiste" })).toMatchObject({ status: 200, path: "\u212Aiste" });
    });

    it("answers with the name a folder really got when it ends with a dot", async () => {
      // Windows leaves the dot away; everywhere else it is part of the name.
      const name = windows ? "Parts" : "Parts.";
      expect(await ask("POST", { folder: "Parts." })).toMatchObject({ status: 201, path: name });
      expect(await onDisk()).toEqual([name]);
      expect((await ask("POST", { folder: "Parts." })).status).toBe(409);
      // Restoring a backup goes on with the name as it was sent.
      const saved = await ask("POST", { path: "Parts.", fileName: "Box.lyl" }, design.slice().buffer);
      expect(saved).toMatchObject({ status: 201 });
      expect(await onDisk(name)).toEqual(["Box.lyl"]);
      await fs.mkdir(path.join(store, "Other"));
      expect(await ask("POST", { path: "Other", renameTo: "Rest. ." })).toMatchObject({ status: 200, path: windows ? "Rest" : "Rest. ." });
      expect((await ask("GET", {})).folders?.map((folder) => folder.name)).toEqual([name, windows ? "Rest" : "Rest. ."]);
      expect((await ask("GET", { path: name })).projects?.map((project) => project.fileName)).toEqual(["Box.lyl"]);
      expect((await ask("DELETE", { path: name, deleteFolder: "1", recursive: "1" })).status).toBe(200);
      expect(await onDisk()).toEqual([windows ? "Rest" : "Rest. ."]);
    });

    it("never deletes, renames, moves or lists the neighbour of a folder with a dot at the end that is gone", async () => {
      await fs.mkdir(path.join(store, "Parts"));
      await fs.writeFile(path.join(store, "Parts", "Box.lyl"), design);
      await fs.mkdir(path.join(store, "Other"));
      expect((await ask("DELETE", { path: "Parts.", deleteFolder: "1", recursive: "1" })).status).toBe(404);
      expect((await ask("DELETE", { path: "Parts.", fileName: "Box.lyl" })).status).toBe(404);
      expect((await ask("POST", { path: "Parts.", renameTo: "Else" })).status).toBe(404);
      expect((await ask("POST", { path: "Parts.", moveFolderTo: "Other" })).status).toBe(404);
      expect((await ask("POST", { path: "Parts.", fileName: "Box.lyl", moveTo: "Other" })).status).toBe(404);
      expect((await ask("GET", { path: "Parts." })).status).toBe(404);
      expect(await onDisk()).toEqual(["Other", "Parts"]);
      expect(await onDisk("Parts")).toEqual(["Box.lyl"]);
    });

    it("still opens, renames and deletes a folder that was made with the dot, and leaves its neighbour alone", async () => {
      // PHP on Windows cannot open such a folder, before as now.
      if (windows && server === "store.php") return;
      for (const name of ["Parts", "Parts."]) {
        await fs.mkdir(path.join(store, name));
        await fs.writeFile(path.join(store, name, `${name.length}.lyl`), design);
      }
      expect((await ask("GET", { path: "Parts." })).projects?.map((project) => project.fileName)).toEqual(["6.lyl"]);
      expect((await ask("POST", { folder: "Parts." })).status).toBe(409);
      expect((await ask("POST", { path: "Parts.", fileName: "Box.lyl" }, design.slice().buffer)).status).toBe(201);
      expect(await onDisk("Parts.")).toEqual(["6.lyl", "Box.lyl"]);
      expect((await ask("POST", { path: "Parts.", renameTo: "Else" })).status).toBe(200);
      expect(await onDisk()).toEqual(["Else", "Parts"]);
      await fs.rename(path.join(store, "Else"), path.join(store, "Parts."));
      expect((await ask("DELETE", { path: "Parts.", deleteFolder: "1", recursive: "1" })).status).toBe(200);
      expect(await onDisk()).toEqual(["Parts"]);
      expect(await onDisk("Parts")).toEqual(["5.lyl"]);
    });

    it("takes a new folder for the same place as one that is being changed, dot at the end or not", async () => {
      if (!windows) return;
      await fs.writeFile(path.join(store, ".Parts.dir.lock"), "somebody else");
      expect((await ask("POST", { folder: "Parts." })).status).toBe(409);
      expect(await onDisk()).toEqual([]);
    });
  });
}
