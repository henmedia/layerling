import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject, LYL_MEDIA_TYPE } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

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

function post(query: string, init: { body?: BodyInit; headers?: Record<string, string> } = {}) {
  return POST(new Request(`http://localhost/api/shared-projects?${query}`, {
    method: "POST",
    headers: { Origin: "http://localhost", ...init.headers },
    body: init.body,
  }));
}

function get(query = "") {
  return GET(new Request(`http://localhost/api/shared-projects${query ? `?${query}` : ""}`));
}

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe("audit gp3-01: moving a project clears stale target descriptions before carrying thumbnail", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp3-01-move-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("does not resurrect a stale description at the same revision in the target folder when moving a design with a thumbnail", async () => {
    const bytes = await packageBytes("Box");
    const form = new FormData();
    form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer], { type: LYL_MEDIA_TYPE }), "Box.lyl");
    form.append("thumbnail", new Blob([PNG_BYTES], { type: "image/png" }), "Box.lyl.png");
    const created = await post("fileName=Box.lyl", { body: form });
    expect(created.status).toBe(201);
    const { project } = await created.json() as { project: { revision: string; thumbnailUrl?: string; description?: string } };
    expect(project.thumbnailUrl).toBeTruthy();
    expect(project.description).toBeUndefined();

    // Plant a stale description at the exact same revision in the target folder.
    const targetDir = path.join(root, "Dest");
    const targetThumbs = path.join(targetDir, ".thumbnails");
    await fs.mkdir(targetThumbs, { recursive: true });
    const staleDesc = path.join(targetThumbs, `Box.lyl.${project.revision}.txt`);
    await fs.writeFile(staleDesc, "stale old description", "utf8");

    const moved = await post("fileName=Box.lyl&moveTo=Dest", { headers: { "If-Match": `"${project.revision}"` } });
    expect(moved.status).toBe(200);
    const movedPayload = await moved.json() as { project: { revision: string; thumbnailUrl?: string; description?: string } };
    expect(movedPayload.project.thumbnailUrl).toBeTruthy();
    expect(movedPayload.project.description).toBeUndefined();

    // The stale description must be removed on disk and absent from subsequent listings.
    await expect(fs.stat(staleDesc)).rejects.toMatchObject({ code: "ENOENT" });
    const listing = await get("path=Dest");
    expect(listing.status).toBe(200);
    const listed = await listing.json() as { projects: Array<{ fileName: string; description?: string; thumbnailUrl?: string }> };
    expect(listed.projects).toHaveLength(1);
    expect(listed.projects[0].thumbnailUrl).toBeTruthy();
    expect(listed.projects[0].description).toBeUndefined();
  });

  it("keeps store.php in parity with route.ts by clearing target thumbnails/descriptions before moving the source thumbnail", async () => {
    const phpSource = await fs.readFile(path.resolve(process.cwd(), "apps/web/public/store.php"), "utf8");
    const handleMoveStart = phpSource.indexOf("function handle_move(");
    const handleMoveEnd = phpSource.indexOf("function handle_rename_file(");
    const handleMoveBody = phpSource.slice(handleMoveStart, handleMoveEnd);
    const clearIndex = handleMoveBody.indexOf("remove_thumbnails($target, $fileName);");
    const renameThumbIndex = handleMoveBody.indexOf("carry_pictures($folder, $fileName, $currentStat, $target, $fileName, $movedRevision)");
    expect(clearIndex).toBeGreaterThan(0);
    expect(renameThumbIndex).toBeGreaterThan(clearIndex);

    if (hasPhpCli()) {
      const storePhpPath = path.resolve(process.cwd(), "apps/web/public/store.php");
      const syntaxCheck = execFileSync("php", ["-l", storePhpPath], { encoding: "utf8" });
      expect(syntaxCheck).toContain("No syntax errors detected");
    }
  });
});
