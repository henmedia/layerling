import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A design whose ending is written in capitals ("Box.LYL", put into the folder by hand or by a sync program) was
 * listed, but opening, deleting, moving, renaming and duplicating it answered 400. Both servers run through the same
 * cases. Whether "Box.LYL" and "Box.lyl" are one file depends on the disk: Windows and macOS say yes, Linux says no,
 * and saving must lose nothing on either.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

type Listed = { fileName: string; revision: string; thumbnailUrl?: string };
type Call = (method: "GET" | "POST" | "DELETE", query: Record<string, string>, init?: { revision?: string; body?: FormData }) => Promise<Response>;

let root = "";
let previous: string | undefined;
let packageBytes: Uint8Array;

const phpAvailable = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const nodeRoute: Call = (method, query, init = {}) => {
  const headers = new Headers({ Origin: "http://localhost" });
  if (init.revision !== undefined) headers.set("If-Match", `"${init.revision}"`);
  const request = new Request(`http://localhost/api/shared-projects?${new URLSearchParams(query)}`, { method, headers, body: init.body });
  return (method === "GET" ? GET : method === "POST" ? POST : DELETE)(request);
};

let phpServer: ChildProcess | null = null;
let phpOrigin = "";
const phpRoute: Call = (method, query, init = {}) => {
  const headers = new Headers({ Origin: phpOrigin });
  if (init.revision !== undefined) headers.set("If-Match", `"${init.revision}"`);
  return fetch(`${phpOrigin}/store.php?${new URLSearchParams(query)}`, { method, headers, body: init.body });
};

async function freePort() {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      probe.close(() => (address && typeof address === "object" ? resolve(address.port) : reject(new Error("no port"))));
    });
  });
}

function cases(call: Call) {
  const list = async () => (await (await call("GET", {})).json() as { projects: Listed[] }).projects;
  const only = async () => {
    const projects = await list();
    expect(projects).toHaveLength(1);
    return projects[0];
  };
  const put = (name: string, bytes: Uint8Array = packageBytes) => fs.writeFile(path.join(root, name), bytes);
  // PHP takes its locks away after it has answered, so one may still be seen here.
  const onDisk = async () => (await fs.readdir(root)).filter((name) => !name.startsWith(".") && !name.endsWith(".lock")).sort();
  const pictures = () => fs.readdir(path.join(root, ".thumbnails")).catch(() => [] as string[]);
  const save = (fileName: string, revision: string, picture = true) => {
    const body = new FormData();
    body.append("project", new Blob([packageBytes.slice().buffer as ArrayBuffer]), "project.lyl");
    if (picture) body.append("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), "picture.png");
    return call("POST", { fileName }, { revision, body });
  };
  /** Whether the disk takes both spellings for one file. */
  const ignoresCase = async () => {
    await fs.writeFile(path.join(root, ".probe"), "");
    return fs.access(path.join(root, ".PROBE")).then(() => true, () => false);
  };

  for (const fileName of ["Box.LYL", "Old.SKF", "Mixed.Lyl"]) {
    it(`opens and deletes ${fileName}`, async () => {
      await put(fileName);
      const listed = await only();
      expect(listed.fileName).toBe(fileName);
      const opened = await call("GET", { fileName });
      expect(opened.status).toBe(200);
      expect(new Uint8Array(await opened.arrayBuffer())).toEqual(new Uint8Array(packageBytes));
      expect((await call("DELETE", { fileName }, { revision: listed.revision })).status).toBe(200);
      expect(await onDisk()).toEqual([]);
    });
  }

  it("moves, renames and duplicates it", async () => {
    await put("Box.LYL");
    await fs.mkdir(path.join(root, "Parts"));
    const { revision } = (await list())[0];
    const copied = await call("POST", { fileName: "Box.LYL", copyTo: "Second" }, { revision });
    expect(copied.status).toBe(201);
    const renamed = await call("POST", { fileName: "Box.LYL", renameFileTo: "Box" }, { revision });
    expect(renamed.status).toBe(200);
    expect(await onDisk()).toEqual(["Box.lyl", "Parts", "Second.lyl"]);
    await put("Third.LYL");
    const third = (await list()).find((project) => project.fileName === "Third.LYL")!;
    expect((await call("POST", { fileName: "Third.LYL", moveTo: "Parts" }, { revision: third.revision })).status).toBe(200);
    expect(await fs.readdir(path.join(root, "Parts"))).toContain("Third.LYL");
  });

  it("saves it back as .lyl and loses nothing", async () => {
    await put("Box.LYL", new TextEncoder().encode("the old contents"));
    const { revision } = await only();
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `Box.LYL.${revision}.png`), PNG);

    const saved = await save("Box.LYL", revision);

    expect(saved.status).toBe(200);
    const { project } = await saved.json() as { project: Listed };
    expect(project.fileName).toBe("Box.lyl");
    expect(await onDisk()).toEqual(["Box.lyl"]);
    expect(new Uint8Array(await fs.readFile(path.join(root, "Box.lyl")))).toEqual(new Uint8Array(packageBytes));
    expect(await pictures()).toEqual([`Box.lyl.${project.revision}.png`]);
    const listed = await only();
    expect(listed).toMatchObject({ fileName: "Box.lyl", revision: project.revision });
    expect(listed.thumbnailUrl).toBeTruthy();
    // The next save goes to the name that was answered.
    expect((await save("Box.lyl", project.revision)).status).toBe(200);
    expect(await onDisk()).toEqual(["Box.lyl"]);
  });

  it("keeps the picture when the same bytes are saved at once", async () => {
    await put("Box.LYL");
    const { revision } = await only();
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `Box.LYL.${revision}.png`), PNG);
    const { project } = await (await save("Box.LYL", revision)).json() as { project: Listed };
    expect(await pictures()).toEqual([`Box.lyl.${project.revision}.png`]);
  });

  it("refuses a save against another revision and leaves the file as it is", async () => {
    await put("Box.LYL", new TextEncoder().encode("the old contents"));
    expect((await save("Box.LYL", "1-1")).status).toBe(409);
    expect(await onDisk()).toEqual(["Box.LYL"]);
    expect(await fs.readFile(path.join(root, "Box.LYL"), "utf8")).toBe("the old contents");
  });

  it("says the design was changed when another tab has already saved it as .lyl", async () => {
    await put("Box.LYL", new TextEncoder().encode("the old contents"));
    const { revision } = await only();
    expect((await save("Box.LYL", revision)).status).toBe(200);
    const second = await save("Box.LYL", revision);
    expect(second.status).toBe(409);
    expect((await second.json() as { error: string }).error).toContain("changed after you opened it");
  });

  it("does not write over a second design that differs in the ending's case only", async () => {
    if (await ignoresCase()) return; // One file there: the disk cannot hold both.
    await put("Box.LYL", new TextEncoder().encode("the old contents"));
    await put("Box.lyl", new TextEncoder().encode("another design"));
    const revision = (await list()).find((project) => project.fileName === "Box.LYL")!.revision;
    expect((await save("Box.LYL", revision)).status).toBe(409);
    expect(await fs.readFile(path.join(root, "Box.LYL"), "utf8")).toBe("the old contents");
    expect(await fs.readFile(path.join(root, "Box.lyl"), "utf8")).toBe("another design");
  });

  it("saves an .SKF back as .lyl", async () => {
    await put("Old.SKF", new TextEncoder().encode("the old contents"));
    const { revision } = await only();
    expect((await save("Old.SKF", revision)).status).toBe(200);
    expect(await onDisk()).toEqual(["Old.lyl"]);
  });
}

beforeAll(async () => {
  packageBytes = await exportLylProject({
    projectId: "p1", projectName: "Box", createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1,
  });
});

describe("a design with its ending in capitals, in the Node route", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-upper-node-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });
  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });
  cases(nodeRoute);
});

describe.skipIf(!phpAvailable)("a design with its ending in capitals, in store.php", () => {
  let store = "";
  beforeAll(async () => {
    store = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-upper-php-"));
    const port = await freePort();
    phpOrigin = `http://127.0.0.1:${port}`;
    phpServer = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", path.resolve(__dirname, "../../apps/web/public")], {
      env: { ...process.env, [SHARED_PROJECTS_ENV]: store },
      stdio: "ignore",
    });
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await fetch(`${phpOrigin}/store.php`).then((response) => response.ok, () => false)) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("php -S did not start");
  }, 30000);
  afterAll(async () => {
    const server = phpServer;
    if (server && server.exitCode === null) {
      const ended = new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await ended;
    }
    await fs.rm(store, { recursive: true, force: true });
  });
  beforeEach(async () => {
    root = store;
    for (const name of await fs.readdir(store)) await fs.rm(path.join(store, name), { recursive: true, force: true });
  });
  cases(phpRoute);
});
