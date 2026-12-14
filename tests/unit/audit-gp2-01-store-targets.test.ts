import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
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

async function tryCreateSymlink(target: string, linkPath: string) {
  try {
    await fs.symlink(target, linkPath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EPERM") return false;
    throw error;
  }
}

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

describe("audit gp2-01: shared project stores refuse directories and symlinks at target paths", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp2-01-targets-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("answers 409 (not 500) when saving a project or export over a directory of the same name", async () => {
    await fs.mkdir(path.join(root, "Box.lyl"));
    const bytes = await packageBytes("Box");
    const savedProject = await post("fileName=Box.lyl", {
      headers: { "If-None-Match": "*" },
      body: bytes.slice().buffer as ArrayBuffer,
    });
    expect(savedProject.status).toBe(409);
    expect((await savedProject.json() as { error: string }).error).toContain("already in this folder");
    expect((await fs.lstat(path.join(root, "Box.lyl"))).isDirectory()).toBe(true);

    await fs.mkdir(path.join(root, "Part.stl"));
    const savedExport = await post("exportFile=Part.stl&overwrite=1", {
      body: "solid part\nendsolid part\n",
    });
    expect(savedExport.status).toBe(409);
    const exportPayload = await savedExport.json() as { error: string; exists?: boolean };
    expect(exportPayload.error).toBe("Part.stl is already in that folder");
    expect(exportPayload.exists).toBeUndefined();
    expect((await fs.lstat(path.join(root, "Part.stl"))).isDirectory()).toBe(true);
  });

  it("refuses overwriting dangling or live symlinks across save, export, folder create/rename, and project move/rename", async () => {
    const bytes = await packageBytes("Source");
    const created = await post("fileName=Source.lyl", { body: bytes.slice().buffer as ArrayBuffer });
    expect(created.status).toBe(201);
    const { project } = await created.json() as { project: { revision: string } };
    await fs.mkdir(path.join(root, "Dest"));
    await fs.mkdir(path.join(root, "FolderA"));

    const nativeSymlinks = await tryCreateSymlink(path.join(root, "missing-target"), path.join(root, "Dangling.lyl"));
    if (nativeSymlinks) {
      await fs.symlink(path.join(root, "missing-target"), path.join(root, "Dangling.stl"));
      await fs.symlink(path.join(root, "missing-target"), path.join(root, "DanglingFolder"));
      await fs.symlink(path.join(root, "missing-target"), path.join(root, "Dest", "Source.lyl"));
    } else {
      // Windows without symlink privilege: simulate dangling symlinks (stat -> ENOENT, lstat -> symbolic link).
      const danglingNames = new Set([
        path.join(root, "Dangling.lyl"),
        path.join(root, "Dangling.stl"),
        path.join(root, "DanglingFolder"),
        path.join(root, "Dest", "Source.lyl"),
      ]);
      const realLstat = fs.lstat.bind(fs);
      vi.spyOn(fs, "lstat").mockImplementation((async (target: Parameters<typeof fs.lstat>[0], options?: unknown) => {
        if (danglingNames.has(String(target))) {
          return {
            isSymbolicLink: () => true,
            isFile: () => false,
            isDirectory: () => false,
          } as Awaited<ReturnType<typeof fs.lstat>>;
        }
        return realLstat(target, options as never);
      }) as typeof fs.lstat);
    }

    const saveOverLink = await post("fileName=Dangling.lyl", {
      headers: { "If-None-Match": "*" },
      body: bytes.slice().buffer as ArrayBuffer,
    });
    expect(saveOverLink.status).toBe(409);

    const exportOverLink = await post("exportFile=Dangling.stl&overwrite=1", {
      body: "solid x\nendsolid x\n",
    });
    expect(exportOverLink.status).toBe(409);

    const createFolderOverLink = await post("folder=DanglingFolder");
    expect(createFolderOverLink.status).toBe(409);

    const renameFolderOverLink = await post("path=FolderA&renameTo=DanglingFolder");
    expect(renameFolderOverLink.status).toBe(409);

    const renameProjectOverLink = await post("fileName=Source.lyl&renameFileTo=Dangling", {
      headers: { "If-Match": `"${project.revision}"` },
    });
    expect(renameProjectOverLink.status).toBe(409);

    const moveProjectOverLink = await post("fileName=Source.lyl&moveTo=Dest", {
      headers: { "If-Match": `"${project.revision}"` },
    });
    expect(moveProjectOverLink.status).toBe(409);

    if (nativeSymlinks) {
      expect((await fs.lstat(path.join(root, "Dangling.lyl"))).isSymbolicLink()).toBe(true);
      expect((await fs.lstat(path.join(root, "Dangling.stl"))).isSymbolicLink()).toBe(true);
      expect((await fs.lstat(path.join(root, "DanglingFolder"))).isSymbolicLink()).toBe(true);
      expect((await fs.lstat(path.join(root, "Dest", "Source.lyl"))).isSymbolicLink()).toBe(true);
    }
  });

  it("store.php checks path_exists across folder, project, and export target paths and passes php -l", async () => {
    const phpPath = path.join(process.cwd(), "apps/web/public/store.php");
    const php = await fs.readFile(phpPath, "utf8");
    expect(php).toContain("function path_exists(string $path): bool");
    expect(php).toContain("return is_link($path) || file_exists($path);");
    expect(php).toContain("$currentOccupied = $currentStat === null && path_exists($filePath);");
    expect(php).toContain("if (!$exists && path_exists($filePath))");
    if (hasPhpCli()) {
      execFileSync("php", ["-l", phpPath], { stdio: "pipe" });
    }
  });
});
