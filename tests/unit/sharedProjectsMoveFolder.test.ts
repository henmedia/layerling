import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";

/*
 * Moving folders into other folders on the Server tab (Discussion #2641):
 * designs, thumbnails, descriptions and nested subfolders travel with the
 * directory, while invalid targets and name collisions are refused.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const THUMBNAILS_DIRECTORY = ".thumbnails";

let root = "";
let previousRoot: string | undefined;

function moveFolderRequest(folderPath: string, targetPath: string, origin = "http://localhost") {
  const query = new URLSearchParams({ moveFolderTo: targetPath });
  if (folderPath) query.set("path", folderPath);
  return new Request(`http://localhost/api/shared-projects?${query.toString()}`, {
    method: "POST",
    headers: { Origin: origin },
  });
}

async function list(folder = "") {
  const query = folder ? `?path=${encodeURIComponent(folder)}` : "";
  const response = await GET(new Request(`http://localhost/api/shared-projects${query}`));
  return await response.json() as {
    path: string;
    folders: Array<{ name: string }>;
    allFolders: string[];
    projects: Array<{ fileName: string; path?: string; thumbnailUrl?: string; description?: string }>;
  };
}

describe("moving folders in the shared server store (Discussion #2641)", () => {
  beforeEach(async () => {
    previousRoot = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-shared-move-folder-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previousRoot === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("moves a folder with its designs, thumbnails, descriptions and subfolders", async () => {
    await fs.mkdir(path.join(root, "Source", "Nested"), { recursive: true });
    await fs.mkdir(path.join(root, "Source", THUMBNAILS_DIRECTORY), { recursive: true });
    await fs.mkdir(path.join(root, "Target"), { recursive: true });
    await fs.writeFile(path.join(root, "Source", "Part.lyl"), "design-bytes");
    await fs.writeFile(path.join(root, "Source", "Nested", "Inner.lyl"), "inner-bytes");
    const stat = await fs.stat(path.join(root, "Source", "Part.lyl"));
    const revision = `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
    await fs.writeFile(path.join(root, "Source", THUMBNAILS_DIRECTORY, `Part.lyl.${revision}.png`), "png");
    await fs.writeFile(path.join(root, "Source", THUMBNAILS_DIRECTORY, `Part.lyl.${revision}.txt`), "A bracket");

    const response = await POST(moveFolderRequest("Source", "Target"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ moved: true, from: "Source", path: "Target/Source" });
    await expect(fs.access(path.join(root, "Source"))).rejects.toThrow();
    expect(await fs.readFile(path.join(root, "Target", "Source", "Part.lyl"), "utf8")).toBe("design-bytes");
    expect(await fs.readFile(path.join(root, "Target", "Source", "Nested", "Inner.lyl"), "utf8")).toBe("inner-bytes");

    const listed = await list("Target/Source");
    expect(listed.projects).toHaveLength(1);
    expect(listed.projects[0].thumbnailUrl).toBeTruthy();
    expect(listed.projects[0].description).toBe("A bracket");
    expect(listed.allFolders).toEqual(["Target", "Target/Source", "Target/Source/Nested"]);
  });

  it("moves a nested folder back to the store root", async () => {
    await fs.mkdir(path.join(root, "Parent", "Child"), { recursive: true });

    const response = await POST(moveFolderRequest("Parent/Child", ""));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ moved: true, from: "Parent/Child", path: "Child" });
    const top = await list("");
    expect(top.folders.map((folder) => folder.name)).toEqual(["Child", "Parent"]);
    expect(top.allFolders).toEqual(["Child", "Parent"]);
  });

  it("moves folders with emoji names cleanly", async () => {
    await fs.mkdir(path.join(root, "\u{1F4A1} Ideas"), { recursive: true });
    await fs.mkdir(path.join(root, "Archive"), { recursive: true });

    const response = await POST(moveFolderRequest("\u{1F4A1} Ideas", "Archive"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ moved: true, from: "\u{1F4A1} Ideas", path: "Archive/\u{1F4A1} Ideas" });
  });

  it("refuses moving the store root or the top-level Custom shapes folder", async () => {
    await fs.mkdir(path.join(root, "Custom shapes", "Brackets"), { recursive: true });
    await fs.mkdir(path.join(root, "Target"), { recursive: true });

    expect((await POST(moveFolderRequest("", "Target"))).status).toBe(400);
    expect((await POST(moveFolderRequest("Custom shapes", "Target"))).status).toBe(400);
    // Folders inside Custom shapes may still be moved.
    const inner = await POST(moveFolderRequest("Custom shapes/Brackets", "Target"));
    expect(inner.status).toBe(200);
  });

  it("refuses moving a folder into itself or into one of its own subfolders", async () => {
    await fs.mkdir(path.join(root, "A", "B", "C"), { recursive: true });

    expect((await POST(moveFolderRequest("A", "A"))).status).toBe(400);
    expect((await POST(moveFolderRequest("A", "A/B"))).status).toBe(400);
    expect((await POST(moveFolderRequest("A", "A/B/C"))).status).toBe(400);
  });

  it("refuses moving a folder into the folder that already holds it", async () => {
    await fs.mkdir(path.join(root, "A", "B"), { recursive: true });

    expect((await POST(moveFolderRequest("A", ""))).status).toBe(409);
    expect((await POST(moveFolderRequest("A/B", "A"))).status).toBe(409);
  });

  it("refuses with 409 when the target already holds a folder of that name (also differing only in case)", async () => {
    await fs.mkdir(path.join(root, "Box"), { recursive: true });
    await fs.mkdir(path.join(root, "Target", "box"), { recursive: true });

    const response = await POST(moveFolderRequest("Box", "Target"));

    expect(response.status).toBe(409);
    await expect(fs.stat(path.join(root, "Box"))).resolves.toBeTruthy();
    await expect(fs.stat(path.join(root, "Target", "box"))).resolves.toBeTruthy();
  });

  it("refuses targets outside the store root, missing targets, and cross-origin requests", async () => {
    await fs.mkdir(path.join(root, "A"), { recursive: true });

    expect((await POST(moveFolderRequest("A", "../outside"))).status).toBe(400);
    expect((await POST(moveFolderRequest("A", "DoesNotExist"))).status).toBe(404);
    expect((await POST(moveFolderRequest("A", "", "https://evil.example"))).status).toBe(403);
  });
});
