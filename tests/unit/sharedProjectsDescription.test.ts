import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject, readLylCardText, withLylDescription } from "@/lib/lylProject";
import { loadServerDescription, saveServerDescription, sendServerDescription } from "@/lib/serverDescription";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The description of a design on the server (Discussion #2278): it comes along with a save, lies beside the
 * design's picture, is in the listing and the search, goes with the file wherever that goes, and is written
 * into the file itself when it is changed on the start page.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);

let root = "";
let previous: string | undefined;

type Listed = { fileName: string; revision: string; name: string; description?: string; thumbnailUrl?: string };

async function listing(query = "") {
  const response = await GET(new Request(`http://localhost/api/shared-projects${query}`));
  return (await response.json() as { projects: Listed[] }).projects;
}

const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

async function packageBytes(description = "") {
  return exportLylProject({
    projectId: "p1",
    projectName: "Box",
    description,
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

function post(query: string, init: { body?: BodyInit; revision?: string } = {}) {
  const headers = new Headers({ Origin: "http://localhost" });
  if (init.revision) headers.set("If-Match", `"${init.revision}"`);
  return POST(new Request(`http://localhost/api/shared-projects?${query}`, { method: "POST", headers, body: init.body }));
}

async function save(fileName: string, options: { description?: string; picture?: boolean; revision?: string } = {}) {
  const form = new FormData();
  form.append("project", new Blob([(await packageBytes(options.description)).slice().buffer as ArrayBuffer]), fileName);
  if (options.picture !== false) form.append("thumbnail", new Blob([PNG]), `${fileName}.png`);
  if (options.description) form.append("description", options.description);
  return post(`fileName=${encodeURIComponent(fileName)}`, { body: form, revision: options.revision });
}

const textFiles = async (folder = "") => (await fs.readdir(path.join(root, folder, ".thumbnails")).catch(() => [] as string[])).filter((name) => name.endsWith(".txt"));

describe("the description of a design on the server", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-shared-description-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("is in the listing and the search after a save, cleaned like the browser's", async () => {
    expect((await save("Box.lyl", { description: "Size: 4  \r\nPETG\u0007\n\n" })).status).toBe(201);
    expect((await listing())[0].description).toBe("Size: 4\nPETG");
    expect((await listing("?search=box"))[0].description).toBe("Size: 4\nPETG");
  });

  it("goes when a later save has none", async () => {
    await save("Box.lyl", { description: "old" });
    const [first] = await listing();
    expect((await save("Box.lyl", { revision: first.revision })).status).toBe(200);
    expect((await listing())[0].description).toBeUndefined();
    expect(await textFiles()).toEqual([]);
  });

  it("comes with a design that has no picture, and nothing else may leave the picture out", async () => {
    expect((await save("Box.lyl", { description: "no picture", picture: false })).status).toBe(201);
    expect((await listing())[0]).toMatchObject({ description: "no picture" });
    expect((await save("Other.lyl", { picture: false })).status).toBe(400);
  });

  it("goes with the file when it is copied, renamed and moved, and goes with it when it is deleted", async () => {
    await save("Box.lyl", { description: "mine" });
    let [box] = await listing();
    expect((await post("fileName=Box.lyl&copyTo=Copy", { revision: box.revision })).status).toBe(201);
    expect((await listing()).map((entry) => entry.description)).toEqual(["mine", "mine"]);

    expect((await post("fileName=Box.lyl&renameFileTo=Crate", { revision: box.revision })).status).toBe(200);
    box = (await listing()).find((entry) => entry.fileName === "Crate.lyl")!;
    expect(box.description).toBe("mine");

    await fs.mkdir(path.join(root, "shelf"));
    expect((await post("fileName=Crate.lyl&moveTo=shelf", { revision: box.revision })).status).toBe(200);
    const [moved] = await listing("?path=shelf");
    expect(moved.description).toBe("mine");
    expect(await textFiles()).toHaveLength(1);

    const removed = await DELETE(new Request("http://localhost/api/shared-projects?fileName=Crate.lyl&path=shelf", {
      method: "DELETE",
      headers: { Origin: "http://localhost", "If-Match": `"${moved.revision}"` },
    }));
    expect(removed.status).toBe(200);
    expect(await textFiles("shelf")).toEqual([]);
  });

  it("is written into the file from the start page, which keeps its name and picture", async () => {
    await save("Box.lyl", { description: "first" });
    const [box] = await listing();
    // The start page's own requests, answered by the route.
    vi.stubGlobal("fetch", (url: string, init: RequestInit = {}) => {
      const request = new Request(`http://localhost${url}`, { ...init, headers: { Origin: "http://localhost", ...(init.headers as Record<string, string> | undefined) } });
      return init.method === "POST" ? POST(request) : GET(request);
    });
    const url = "/api/shared-projects?fileName=Box.lyl";
    const loaded = await loadServerDescription(url, box.revision);
    expect(loaded).toMatchObject({ description: "first", projectName: "Box", revision: box.revision });

    const saved = await saveServerDescription(url, "Box.lyl", loaded, "second\nline", new Blob([PNG], { type: "image/png" }));
    const [after] = await listing();
    expect(after).toMatchObject({ description: "second\nline", revision: saved.revision });
    expect(after.thumbnailUrl).toBeTruthy();
    const file = await fs.readFile(path.join(root, "Box.lyl"));
    expect(await readLylCardText(new Uint8Array(file))).toEqual({ projectName: "Box", description: "second\nline" });

    // Somebody else saved meanwhile: the one read earlier no longer goes in.
    await expect(saveServerDescription(url, "Box.lyl", loaded, "third", null)).rejects.toThrow(/changed after you opened it/);

    // Emptied, with no picture: the bare package.
    const again = await loadServerDescription(url, saved.revision);
    await saveServerDescription(url, "Box.lyl", again, "", null);
    expect((await listing())[0].description).toBeUndefined();
  });

  it("takes the description of an open design only over the revision its working copy stands at (Discussion #2998)", async () => {
    vi.stubGlobal("fetch", (input: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      headers.set("Origin", "http://localhost");
      const request = new Request(`http://localhost${input}`, { ...init, headers });
      return init?.method === "POST" ? POST(request) : GET(request);
    });
    await save("Box.lyl", { description: "first" });
    const [opened] = await listing();
    const url = "/api/shared-projects?fileName=Box.lyl";
    const picture = vi.fn(async () => new Blob([PNG], { type: "image/png" }));
    const send = (revision: string, description: string) => sendServerDescription({ url, fileName: "Box.lyl", revision, description, picture });

    // The same text again: nothing is written, the revision stays.
    expect(await send(opened.revision, "first")).toBeNull();
    expect(picture).not.toHaveBeenCalled();
    const saved = await send(opened.revision, "mine");
    expect((await listing())[0]).toMatchObject({ description: "mine", revision: saved!.revision });

    // Somebody else changed the file since: refused, and theirs stays.
    expect((await save("Box.lyl", { description: "theirs", revision: saved!.revision })).ok).toBe(true);
    await expect(send(saved!.revision, "mine again")).rejects.toThrow(/changed after you opened it/);
    expect((await listing())[0].description).toBe("theirs");
  });

  it("puts a newer description into a save packed before it, and leaves one packed after it alone (Antigravity round 2)", async () => {
    const before = await packageBytes("old");
    const repacked = await withLylDescription(before, "new");
    // The name is the packed one, whatever the design is called here (Antigravity round 3).
    expect(await readLylCardText(repacked!)).toEqual({ projectName: "Box", description: "new" });
    // The same bytes, not a copy: page.tsx reads from it that later saves need no look any more.
    const after = await packageBytes("new");
    expect(await withLylDescription(after, "new\n")).toBe(after);
    // Unreadable: no error that would stop a save the server takes or refuses by itself.
    expect(await withLylDescription(new Uint8Array([80, 75, 3, 4, 0, 0]), "new")).toBeNull();
    const page = (await fs.readFile("apps/web/src/app/page.tsx", "utf8")).replace(/\r\n/g, "\n");
    const save = page.slice(page.indexOf("const saveActiveProjectToShared"), page.indexOf("const saveExportFileToShared"));
    expect(save.indexOf("withLylDescription(bytes, description).catch(() => null)")).toBeGreaterThan(save.indexOf("await queueSharedStep("));
    expect(save).toContain("readDesignDescription(projectId) === description) describedSinceSaveRef.current.delete(projectId)");
    expect(page.match(/describedSinceSaveRef\.current\.add\(/g)).toHaveLength(2);
  });
});
