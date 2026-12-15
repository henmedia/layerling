import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { sharedProjectSaveTarget } from "@/lib/sharedProjectTarget";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

type Listed = { fileName: string; revision: string; thumbnailUrl?: string; description?: string };
type Call = (method: "GET" | "POST", query: Record<string, string>, init?: { revision?: string; body?: FormData }) => Promise<Response>;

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
  return (method === "GET" ? GET : POST)(request);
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

function edgeCases(call: Call) {
  const list = async (folder = "") => (await (await call("GET", folder ? { path: folder } : {})).json() as { projects: Listed[] }).projects;
  const put = (rel: string, bytes: Uint8Array = packageBytes) => fs.writeFile(path.join(root, rel), bytes);
  const onDisk = async (folder = "") => (await fs.readdir(path.join(root, folder))).filter((name) => !name.startsWith(".") && !name.endsWith(".lock")).sort();
  const pictures = async (folder = "") => (await fs.readdir(path.join(root, folder, ".thumbnails")).catch(() => [] as string[])).sort();
  const save = (fileName: string, revision: string, opts: { picture?: boolean; description?: string } = {}) => {
    const body = new FormData();
    body.append("project", new Blob([packageBytes.slice().buffer as ArrayBuffer]), "project.lyl");
    if (opts.picture !== false) body.append("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), "picture.png");
    if (opts.description !== undefined) body.append("description", opts.description);
    return call("POST", { fileName }, { revision, body });
  };
  const ignoresCase = async () => {
    await fs.writeFile(path.join(root, ".probe"), "");
    return fs.access(path.join(root, ".PROBE")).then(() => true, () => false);
  };

  it("saves a design with a no-break space and uppercase ending as normalized .lyl without overwriting an existing normalized file", async () => {
    await put("Box\u00A01.LYL", new TextEncoder().encode("old"));
    const { revision } = (await list())[0];
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `Box\u00A01.LYL.${revision}.png`), PNG);
    const saved = await save("Box\u00A01.LYL", revision);
    expect(saved.status).toBe(200);
    const { project } = await saved.json() as { project: Listed };
    expect(project.fileName).toBe("Box 1.lyl");
    expect(await onDisk()).toEqual(["Box 1.lyl"]);
    expect(await pictures()).toEqual([`Box 1.lyl.${project.revision}.png`]);

    await put("Box\u00A01.LYL", new TextEncoder().encode("second"));
    const rev2 = (await list()).find((entry) => entry.fileName === "Box\u00A01.LYL")!.revision;
    const conflict = await save("Box\u00A01.LYL", rev2);
    expect(conflict.status).toBe(409);
    expect(await fs.readFile(path.join(root, "Box\u00A01.LYL"), "utf8")).toBe("second");
  });

  it("saves an umlaut name with uppercase ending and replaces its old picture and description", async () => {
    await put("Übung.LYL");
    const { revision } = (await list())[0];
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `Übung.LYL.${revision}.png`), PNG);
    await fs.writeFile(path.join(root, ".thumbnails", `Übung.LYL.${revision}.txt`), "old note");

    const saved = await save("Übung.LYL", revision, { picture: false, description: "new note" });
    expect(saved.status).toBe(200);
    const { project } = await saved.json() as { project: Listed };
    expect(project.fileName).toBe("Übung.lyl");
    expect(project.description).toBe("new note");
    expect(await onDisk()).toEqual(["Übung.lyl"]);
    expect(await pictures()).toEqual([`Übung.lyl.${project.revision}.txt`]);
  });

  it("keeps picture and description when renaming Box.LYL to Box", async () => {
    await put("Box.LYL");
    const { revision } = (await list())[0];
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `Box.LYL.${revision}.png`), PNG);
    await fs.writeFile(path.join(root, ".thumbnails", `Box.LYL.${revision}.txt`), "kept note");

    const renamed = await call("POST", { fileName: "Box.LYL", renameFileTo: "Box" }, { revision });
    expect(renamed.status).toBe(200);
    const { project } = await renamed.json() as { project: Listed };
    expect(project.fileName).toBe("Box.lyl");
    expect(project.description).toBe("kept note");
    expect(await onDisk()).toEqual(["Box.lyl"]);
    expect(await pictures()).toEqual([`Box.lyl.${project.revision}.png`, `Box.lyl.${project.revision}.txt`]);
  });

  it("handles moving Box.LYL into a folder that already holds Box.lyl without data loss", async () => {
    await put("Box.LYL", new TextEncoder().encode("upper"));
    await fs.mkdir(path.join(root, "Target"));
    await put("Target/Box.lyl", new TextEncoder().encode("lower"));
    const { revision } = (await list())[0];

    const moved = await call("POST", { fileName: "Box.LYL", moveTo: "Target" }, { revision });
    if (await ignoresCase()) {
      expect(moved.status).toBe(409);
      expect(await fs.readFile(path.join(root, "Box.LYL"), "utf8")).toBe("upper");
      expect(await fs.readFile(path.join(root, "Target", "Box.lyl"), "utf8")).toBe("lower");
    } else {
      expect(moved.status).toBe(200);
      expect(await fs.readFile(path.join(root, "Target", "Box.LYL"), "utf8")).toBe("upper");
      expect(await fs.readFile(path.join(root, "Target", "Box.lyl"), "utf8")).toBe("lower");
    }
  });

  it("refuses saving Box.LYL when Box.lyl is a directory", async () => {
    if (await ignoresCase()) {
      await fs.mkdir(path.join(root, "Box.LYL"));
      expect((await save("Box.LYL", "1-1")).status).toBe(409);
      expect((await fs.lstat(path.join(root, "Box.LYL"))).isDirectory()).toBe(true);
    } else {
      await put("Box.LYL", new TextEncoder().encode("upper"));
      await fs.mkdir(path.join(root, "Box.lyl"));
      const { revision } = (await list())[0];
      expect((await save("Box.LYL", revision)).status).toBe(409);
      expect(await fs.readFile(path.join(root, "Box.LYL"), "utf8")).toBe("upper");
      expect((await fs.lstat(path.join(root, "Box.lyl"))).isDirectory()).toBe(true);
    }
  });

  it("refuses saving Old.SKF when Old.lyl already exists", async () => {
    await put("Old.SKF", new TextEncoder().encode("skf"));
    await put("Old.lyl", new TextEncoder().encode("lyl"));
    const revision = (await list()).find((entry) => entry.fileName === "Old.SKF")!.revision;
    expect((await save("Old.SKF", revision)).status).toBe(409);
    expect(await fs.readFile(path.join(root, "Old.SKF"), "utf8")).toBe("skf");
    expect(await fs.readFile(path.join(root, "Old.lyl"), "utf8")).toBe("lyl");
  });
}

beforeAll(async () => {
  packageBytes = await exportLylProject({
    projectId: "p1", projectName: "Box", createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1,
  });
});

describe("audit gp4-ext: uppercase ending edge cases (Node route)", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp4ext-node-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });
  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });
  edgeCases(nodeRoute);
});

describe.skipIf(!phpAvailable)("audit gp4-ext: uppercase ending edge cases (store.php)", () => {
  let store = "";
  beforeAll(async () => {
    store = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp4ext-php-"));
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
  edgeCases(phpRoute);
});

describe("audit gp4-ext: page.tsx remembers old fileName when a save normalizes it", () => {
  it("records the replaced fileName in renamedAwayRef in saveActiveProjectToShared and saveSharedDescription", async () => {
    const page = await fs.readFile(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    const save = page.slice(
      page.indexOf("const saveActiveProjectToShared = useCallback("),
      page.indexOf("const saveExportFileToShared = useCallback("),
    );
    expect(save).toContain("if (!detached && saveBackToSource && own && saved.fileName !== own.fileName)");
    expect(save).toContain("(renamedAwayRef.current[projectId] ??= new Set()).add(own.fileName);");
    expect(save).toContain("renamedAwayRef.current[projectId]?.delete(saved.fileName);");

    const desc = page.slice(
      page.indexOf("const saveSharedDescription = useCallback("),
      page.indexOf("const deleteSharedProjectsInTurn = useCallback("),
    );
    expect(desc).toContain("if (saved.fileName && saved.fileName !== live.fileName)");
    expect(desc).toContain("(renamedAwayRef.current[project.id] ??= new Set()).add(live.fileName);");
    expect(desc).toContain("renamedAwayRef.current[project.id]?.delete(saved.fileName);");

    // Without mapping the old targetFileName ("Box.LYL") to the new binding ("Box.lyl"), a queued autosave falls back to saveBackToSource: false.
    expect(sharedProjectSaveTarget({
      projectName: "Box",
      exportName: "Box",
      binding: { fileName: "Box.lyl", revision: "2-2" },
      targetFileName: "Box.LYL",
    }).saveBackToSource).toBe(false);
    expect(sharedProjectSaveTarget({
      projectName: "Box",
      exportName: "Box",
      binding: { fileName: "Box.lyl", revision: "2-2" },
      targetFileName: "Box.lyl",
    })).toEqual({ fileName: "Box.lyl", saveBackToSource: true });
  });
});
