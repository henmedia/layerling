import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The Node route and store.php answer alike: the same names, the same order, the same status and sentence when
 * the disk refuses. Each case here is one where the two differed.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const EMOJI = "\u{1F600}";

let root = "";
let previous: string | undefined;

type Listed = { fileName: string; revision: string; name: string; description?: string; thumbnailUrl?: string };

const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

async function packageBytes(projectName = "Box") {
  return exportLylProject({
    projectId: "p1",
    projectName,
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

function get(query = "") {
  return GET(new Request(`http://localhost/api/shared-projects${query}`));
}

function post(query: string, init: { body?: BodyInit; revision?: string } = {}) {
  const headers = new Headers({ Origin: "http://localhost" });
  if (init.revision !== undefined) headers.set("If-Match", `"${init.revision}"`);
  return POST(new Request(`http://localhost/api/shared-projects?${query}`, { method: "POST", headers, body: init.body }));
}

async function save(fileName: string | null, options: { description?: string; picture?: Uint8Array | false; revision?: string; projectName?: string } = {}) {
  const form = new FormData();
  form.append("project", new Blob([(await packageBytes(options.projectName)).slice().buffer as ArrayBuffer]), "project.lyl");
  if (options.picture !== false) form.append("thumbnail", new Blob([(options.picture ?? PNG).slice().buffer as ArrayBuffer]), "picture.png");
  if (options.description) form.append("description", options.description);
  return post(fileName === null ? "" : `fileName=${encodeURIComponent(fileName)}`, { body: form, revision: options.revision });
}

/** A disk error as the file system raises it. */
function diskError(code = "EACCES") {
  return Object.assign(new Error(`${code}: permission denied`), { code, syscall: "test" });
}

describe("the Node route answers as store.php does", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-shared-parity-"));
    process.env[SHARED_PROJECTS_ENV] = root;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("cuts a long name between characters, not inside an emoji", async () => {
    const response = await save(`${"a".repeat(110)}${EMOJI.repeat(10)}.lyl`);
    expect(response.status).toBe(201);
    const { project } = await response.json() as { project: Listed };
    // 115 characters: the 110 letters and five whole emoji, each of them two UTF-16 units.
    expect(project.name).toBe(`${"a".repeat(110)}${EMOJI.repeat(5)}`);
    expect((await get(`?fileName=${encodeURIComponent(project.fileName)}`)).status).toBe(200);
  });

  it("accepts a name of 115 characters that store.php wrote, also when it is longer in UTF-16 units", async () => {
    const fileName = `${"a".repeat(100)}${EMOJI.repeat(15)}.lyl`;
    await fs.writeFile(path.join(root, fileName), await packageBytes());
    expect((await get(`?fileName=${encodeURIComponent(fileName)}`)).status).toBe(200);
    // One character more is not a name either server writes.
    expect((await get(`?fileName=${encodeURIComponent(`${"a".repeat(101)}${EMOJI.repeat(15)}.lyl`)}`)).status).toBe(400);
  });

  it("cuts the name of an export the same way", async () => {
    const response = await post(`exportFile=${encodeURIComponent(`${"a".repeat(110)}${EMOJI.repeat(10)}.stl`)}`, { body: "solid x\nendsolid x\n" });
    expect(response.status).toBe(201);
    expect((await response.json() as { file: { fileName: string } }).file.fileName).toBe(`${"a".repeat(110)}${EMOJI.repeat(5)}.stl`);
  });

  it("turns the wide blanks of a pasted name into one plain blank", async () => {
    const response = await save(" Halter  links　.lyl");
    expect((await response.json() as { project: Listed }).project.fileName).toBe("Halter links.lyl");
  });

  it("does not list a design whose name starts with a dot", async () => {
    await fs.writeFile(path.join(root, ".hidden.lyl"), await packageBytes());
    await fs.writeFile(path.join(root, "shown.lyl"), await packageBytes());
    const listed = await (await get()).json() as { projects: Listed[]; total: number };
    expect(listed.projects.map((project) => project.fileName)).toEqual(["shown.lyl"]);
    expect(listed.total).toBe(1);
  });

  it("sorts folders with umlauts beside their plain letters, whatever the case", async () => {
    for (const name of ["Zebra", "ärger", "apfel", "Öl", "Äpfel", "Straße", "Strasse", "\u{1F600}", "￥"]) await fs.mkdir(path.join(root, name));
    const listed = await (await get()).json() as { folders: Array<{ name: string }> };
    expect(listed.folders.map((folder) => folder.name)).toEqual([
      // "apfel" twice over: equal without case and accent, so the spelling decides, by Unicode number.
      "apfel", "Äpfel", "ärger", "Öl", "Strasse", "Straße", "Zebra",
      // By Unicode number, not by UTF-16 unit: U+FFE5 comes before U+1F600.
      "￥", "\u{1F600}",
    ]);
    const found = await (await get("?search=e")).json() as { folders: Array<{ name: string }> };
    expect(found.folders.map((folder) => folder.name)).toEqual(["apfel", "Äpfel", "ärger", "Strasse", "Straße", "Zebra"]);
  });

  it("answers a picture over 5 MB with 413", async () => {
    const picture = new Uint8Array(5 * 1024 * 1024 + 1);
    picture.set(PNG);
    const response = await save("big.lyl", { picture });
    expect(response.status).toBe(413);
    expect((await response.json() as { error: string }).error).toBe("Shared project thumbnail exceeds the 5 MB size limit");
  });

  it("saves the design without picture and description when the picture folder cannot be written", async () => {
    // A file where the folder should be: nothing can be written into it.
    await fs.writeFile(path.join(root, ".thumbnails"), "in the way");
    const response = await save("plain.lyl", { description: "kept in the file only" });
    expect(response.status).toBe(201);
    const { project } = await response.json() as { project: Listed };
    expect(project.thumbnailUrl).toBeUndefined();
    expect(project.description).toBeUndefined();
    expect((await fs.readdir(root)).sort()).toEqual([".thumbnails", "plain.lyl"]);
  });

  it("names the design after the project inside the package when the request names none", async () => {
    const response = await save(null, { projectName: "Kabelhalter" });
    expect(response.status).toBe(201);
    expect((await response.json() as { project: Listed }).project.fileName).toBe("Kabelhalter.lyl");
  });

  it("takes an empty If-Match as none", async () => {
    // A new design: no revision to check, so it is created.
    expect((await save("neu.lyl", { revision: "" })).status).toBe(201);
    // Moving needs a revision: an empty one is asked for, not compared.
    await fs.mkdir(path.join(root, "Ziel"));
    expect((await post("fileName=neu.lyl&moveTo=Ziel", { revision: "" })).status).toBe(428);
  });

  it("answers a folder that cannot be created or renamed with 500 and store.php's sentence", async () => {
    const mkdir = fs.mkdir.bind(fs);
    vi.spyOn(fs, "mkdir").mockImplementation(((target: string, options?: unknown) =>
      path.basename(String(target)) === "Neu" ? Promise.reject(diskError()) : mkdir(target, options as never)) as typeof fs.mkdir);
    const created = await post("folder=Neu");
    expect(created.status).toBe(500);
    expect((await created.json() as { error: string }).error).toBe("The folder could not be created");

    await fs.mkdir(path.join(root, "Alt"));
    vi.spyOn(fs, "rename").mockRejectedValue(diskError("EPERM"));
    const renamed = await post("path=Alt&renameTo=Anders");
    expect(renamed.status).toBe(500);
    expect((await renamed.json() as { error: string }).error).toBe("The folder could not be renamed");
  });

  it("answers a design that cannot be moved, renamed or duplicated with 500 and store.php's sentence", async () => {
    const { project } = await (await save("teil.lyl")).json() as { project: Listed };
    await fs.mkdir(path.join(root, "Ziel"));
    vi.spyOn(fs, "rename").mockRejectedValue(diskError("EPERM"));
    const moved = await post("fileName=teil.lyl&moveTo=Ziel", { revision: project.revision });
    expect(moved.status).toBe(500);
    expect((await moved.json() as { error: string }).error).toBe("The project could not be moved");
    const renamed = await post("fileName=teil.lyl&renameFileTo=anders", { revision: project.revision });
    expect(renamed.status).toBe(500);
    expect((await renamed.json() as { error: string }).error).toBe("The project could not be renamed");
    vi.spyOn(fs, "copyFile").mockRejectedValue(diskError("ENOSPC"));
    const copied = await post("fileName=teil.lyl&copyTo=kopie", { revision: project.revision });
    expect(copied.status).toBe(500);
    expect((await copied.json() as { error: string }).error).toBe("The project could not be duplicated");
    // Nothing is left behind, neither a lock nor half a copy.
    expect((await fs.readdir(root)).filter((name) => name !== ".thumbnails").sort()).toEqual(["Ziel", "teil.lyl"]);
  });

  it("answers an export that cannot be put in place with 500 and store.php's sentence", async () => {
    vi.spyOn(fs, "rename").mockRejectedValue(diskError("EPERM"));
    const response = await post("exportFile=teil.stl", { body: "solid x\nendsolid x\n" });
    expect(response.status).toBe(500);
    expect((await response.json() as { error: string }).error).toBe("The finished file could not be moved into place");
    expect(await fs.readdir(root)).toEqual([]);
  });

  it("keeps a save whose old .skf cannot be removed", async () => {
    await fs.writeFile(path.join(root, "alt.skf"), await packageBytes());
    const listed = await (await get()).json() as { projects: Listed[] };
    const unlink = fs.unlink.bind(fs);
    vi.spyOn(fs, "unlink").mockImplementation(((target: string) =>
      String(target).endsWith("alt.skf") ? Promise.reject(diskError("EPERM")) : unlink(target)) as typeof fs.unlink);
    const response = await save("alt.skf", { revision: listed.projects[0].revision });
    expect(response.status).toBe(200);
    expect((await response.json() as { project: Listed }).project.fileName).toBe("alt.lyl");
  });
});
