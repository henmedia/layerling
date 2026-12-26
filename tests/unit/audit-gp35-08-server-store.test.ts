import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

/*
 * What the two servers of the shared designs let into the store and out of it: the Node route here, and store.php in a
 * PHP of its own where one is installed. Both are asked the same and answer the same.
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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-08-")));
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

type Answer = { status: number; error?: string; path?: string; projects?: Array<{ fileName: string; revision: string }>; project?: { fileName: string; revision: string }; file?: { fileName: string } };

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
    const saveExport = (exportFile: string, text: string) => ask("POST", { exportFile }, new TextEncoder().encode(text));

    beforeEach(async () => {
      store = path.join(base, "php", "store");
      if (server === "the Node route") {
        store = path.join(base, "node");
        process.env[SHARED_PROJECTS_ENV] = store;
      }
      await fs.rm(store, { recursive: true, force: true });
      await fs.mkdir(store);
    });

    // Windows gives a folder a second, short name on many disks, and that one has no dot in front.
    it("does not open a hidden folder under the short name Windows gives it", async () => {
      await fs.mkdir(path.join(store, ".users", "anna"), { recursive: true });
      await fs.writeFile(path.join(store, ".users", "anna", "Vase.lyl"), "PK");
      await fs.mkdir(path.join(store, "A folder with a long name"));
      for (const at of [".users/anna", "USERS~1/anna", "USERS~1"]) {
        const listed = await ask("GET", { path: at });
        expect([at, listed.status >= 400, listed.projects ?? []]).toEqual([at, true, []]);
        expect([at, (await ask("POST", { path: at, folder: "New" })).status >= 400]).toEqual([at, true]);
        expect([at, (await ask("DELETE", { path: at, deleteFolder: "1", recursive: "1" })).status >= 400]).toEqual([at, true]);
      }
      expect(await fs.readdir(path.join(store, ".users", "anna"))).toEqual(["Vase.lyl"]);
      // Folders that are no secret open as before.
      expect((await ask("GET", { path: "A folder with a long name" })).status).toBe(200);
    });

    // Windows drops dots at the end of a name, and PHP found "Parts" for "Parts..": what is removed is never a neighbour.
    it("does not take a folder for one whose name ends in dots", async () => {
      await fs.mkdir(path.join(store, "Parts"));
      await fs.writeFile(path.join(store, "Parts", "Vase.lyl"), "PK");
      for (const at of ["Parts.", "Parts..", "Parts..."]) {
        expect([at, (await ask("GET", { path: at })).status]).toEqual([at, 404]);
        expect([at, (await ask("DELETE", { path: at, deleteFolder: "1", recursive: "1" })).status]).toEqual([at, 404]);
        expect([at, (await ask("POST", { path: at, renameTo: "Other" })).status]).toEqual([at, 404]);
      }
      expect(await fs.readdir(path.join(store, "Parts"))).toEqual(["Vase.lyl"]);
      // A restored backup goes on with the name it asked for.
      expect((await ask("POST", { folder: "Lids.." })).status).toBe(201);
      expect((await ask("POST", { path: "Lids..", folder: "Round" })).status).toBe(201);
    });

    it("refuses a drawing with control characters, which XML does not allow and which can hide what it does", async () => {
      const drawing = (attribute: string) => `<?xml version="1.0" encoding="ISO-2022-JP"?><svg xmlns="http://www.w3.org/2000/svg"${attribute}><path d="M0 0"/></svg>`;
      const hidden = drawing(' o\u001b(Bnload="x()"');
      // This is what a program that goes by the encoding named in the file reads.
      expect(new TextDecoder("iso-2022-jp").decode(new TextEncoder().encode(hidden))).toContain(' onload="x()"');
      expect((await saveExport("hidden.svg", hidden)).status).toBe(400);
      expect((await saveExport("plain.svg", drawing(' width="5mm"\r\n\t'))).status).toBe(201);
      expect(await fs.readdir(store).then((names) => names.filter((name) => name.endsWith(".svg")))).toEqual(["plain.svg"]);
    });

    it("refuses a drawing with an element whose name holds a letter beyond A to Z", async () => {
      const drawing = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inside}<path d="M0 0"/></svg>`;
      for (const inside of ['<\u00e9:script xmlns:\u00e9="http://www.w3.org/2000/svg">x()</\u00e9:script>', '<\u6f22:script xmlns:\u6f22="http://www.w3.org/2000/svg">x()</\u6f22:script>', "<\u00e9/>", '<g\u00e9:script xmlns:g\u00e9="http://www.w3.org/2000/svg">x()</g\u00e9:script>']) {
        expect([inside, (await saveExport("prefix.svg", drawing(inside))).status]).toEqual([inside, 400]);
      }
      expect((await saveExport("words.svg", drawing("<!-- 3 < 4 --><title>\u00c4pfel &lt;\u00e9&gt;</title><text>\u6f22\u5b57</text>"))).status).toBe(201);
    });

    it("refuses a mesh or a drawing that is a page behind a form feed", async () => {
      for (const name of ["page.stl", "page.obj", "page.dxf"]) {
        expect([name, (await saveExport(name, "\f\n<html><body>x</body></html>")).status]).toEqual([name, 400]);
      }
      expect((await saveExport("part.obj", "\f# part\nv 0 0 0\n")).status).toBe(201);
    });

    // Apache goes by every ending of a file: with an unknown one at the end it hands out "x.html.lyl" as a page.
    it("writes no name with the ending of a page or a script in its middle", async () => {
      const names: Array<[asked: string, written: string]> = [
        ["Lid.html", "Lid_html"], ["Lid.HTM.v2", "Lid_HTM.v2"], ["a.php", "a_php"], ["a.php8.phtml", "a_php8_phtml"], ["a.phar", "a_phar"], ["a.shtml", "a_shtml"],
        // What only looks like one stays.
        ["Bracket v1.2", "Bracket v1.2"], ["a.htmlx", "a.htmlx"], ["html", "html"], ["photo.phone", "photo.phone"], ["a.svg", "a.svg"],
      ];
      for (const [asked, written] of names) {
        expect((await ask("POST", { fileName: asked }, design)).project?.fileName).toBe(`${written}.lyl`);
        expect((await saveExport(`${asked}.stl`, "solid x")).file?.fileName).toBe(`${written}.stl`);
      }
      const { project } = await ask("POST", { fileName: "First" }, design);
      expect((await ask("POST", { fileName: "First.lyl", copyTo: "Copy.html" }, undefined, project!.revision)).project?.fileName).toBe("Copy_html.lyl");
      expect((await ask("POST", { fileName: "First.lyl", renameFileTo: "Other.php" }, undefined, project!.revision)).project?.fileName).toBe("Other_php.lyl");
    });

    it("does not write a design that has such a name over another that is called as it would be", async () => {
      const other = new Uint8Array(await exportLylProject({ projectId: "p2", projectName: "Other", createdAt: 1, modifiedAt: 1, shapes: [], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
      await fs.writeFile(path.join(store, "Old.html.lyl"), design);
      await fs.writeFile(path.join(store, "Old_html.lyl"), other);
      const { projects } = await ask("GET", {});
      const mine = projects!.find((entry) => entry.fileName === "Old.html.lyl")!;
      const saved = await ask("POST", { fileName: "Old.html.lyl" }, design, mine.revision);
      expect({ status: saved.status, other: Buffer.compare(await fs.readFile(path.join(store, "Old_html.lyl")), other), mine: await fs.readFile(path.join(store, "Old.html.lyl")).then((bytes) => Buffer.compare(bytes, design), () => "gone") }).toEqual({ status: 409, other: 0, mine: 0 });
    });

    it("opens a design that has such a name already, and saves it back without", async () => {
      await fs.writeFile(path.join(store, "Old.html.lyl"), design);
      const [listed] = (await ask("GET", {})).projects!;
      expect(listed.fileName).toBe("Old.html.lyl");
      expect((await ask("GET", { fileName: "Old.html.lyl" })).status).toBe(200);
      expect((await ask("POST", { fileName: "Old.html.lyl" }, design, "1-1")).status).toBe(409);
      const saved = await ask("POST", { fileName: "Old.html.lyl" }, design, listed.revision);
      expect([saved.status, saved.project?.fileName]).toEqual([200, "Old_html.lyl"]);
      expect((await ask("GET", {})).projects?.map((entry) => entry.fileName)).toEqual(["Old_html.lyl"]);
      expect((await ask("DELETE", { fileName: "Old_html.lyl" }, undefined, saved.project!.revision)).status).toBe(200);
    });
  });
}
