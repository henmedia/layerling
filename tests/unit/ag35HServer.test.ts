import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { customShapeFileName } from "@/lib/customShapesServer";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/* Antigravity round 35, points 3, 4, 32 (custom shapes), 38.1, 38.2 and 38.3 (server, start page, custom shapes). */

const root = path.resolve(__dirname, "../..");
const page = readFileSync(path.join(root, "apps/web/src/app/page.tsx"), "utf8");
const customShapes = readFileSync(path.join(root, "apps/web/src/lib/useCustomShapes.ts"), "utf8");

function slice(text: string, from: string, to: string) {
  const start = text.indexOf(from);
  expect(start).toBeGreaterThan(-1);
  const end = text.indexOf(to, start + from.length);
  return text.slice(start, end > start ? end : undefined);
}

describe("3: a save packed before a rename goes into the renamed file", () => {
  it("the rename remembers the name it took away, the save maps it to the binding", () => {
    const rename = slice(page, "const renameSharedProjectFile = async (", "if (!mounted) {");
    expect(rename).toContain("(renamedAwayRef.current[projectId] ??= new Set()).add(binding.fileName);");
    const save = slice(page, "const saveActiveProjectToShared = useCallback(", "const saveExportFileToShared = useCallback(");
    expect(save).toContain("renamedAwayRef.current[projectId]?.has(targetFileName) ? own.fileName : targetFileName");
    expect(save).toContain("targetFileName: meantFile,");
  });

  it("renaming the design writes the list at once", () => {
    const rename = slice(page, "const renameProject = (", "const renameSharedProjectFile = async (");
    expect(rename).toContain("updateProjectsNow((current) =>");
    expect(rename).toContain("projectsRef.current.find((project) => project.id === projectId)?.sharedProject");
  });
});

describe("4: server cards wait for the working copy's save or rename", () => {
  it.each([
    ["const openSharedProject = useCallback(", "const forgetUnsavedDesigns"],
    ["const deleteSharedProject = useCallback(", "const loadSharedDescription"],
    ["const loadSharedDescription = useCallback(", "const saveSharedDescription"],
    ["const saveSharedDescription = useCallback(", "const deleteSharedProjectsInTurn"],
    ["const moveSharedProject = useCallback(", "const duplicateSharedProject"],
    ["const duplicateSharedProject = useCallback(", "const takeSharedProjectIntoBrowser"],
    ["const takeSharedProjectIntoBrowser = useCallback(", "const saveActiveProjectToShared"],
  ])("%s", (from, to) => {
    const action = slice(page, from, to);
    // The two that take the file over read it in the working copy's queue, which waits the same way first.
    expect(action).toMatch(/await (settledSharedCard\(sharedProject\)|readSharedInTurn\(sharedProject, read\))/);
    expect(action).not.toMatch(/storeQuery\([^)]*sharedProject\.fileName\)/);
    expect(action).not.toContain("\"If-Match\": `\"${sharedProject.revision}\"`");
  });

  it("move and description run in the working copy's queue and write the list at once", () => {
    for (const [from, to] of [["const moveSharedProject = useCallback(", "const duplicateSharedProject"], ["const saveSharedDescription = useCallback(", "const deleteSharedProjectsInTurn"]]) {
      const action = slice(page, from!, to!);
      expect(action).toContain("queueSharedStep(workingId, step)");
      expect(action).toContain("updateProjectsNow(");
    }
  });

  it("folders wait for saves inside them", () => {
    expect(slice(page, "const renameStoreFolder = useCallback(", "const deleteStoreFolder")).toContain("await settledSavesUnder(folderPath);");
    expect(slice(page, "const deleteStoreFolder = useCallback(", "const packBackup")).toContain("await settledSavesUnder(folderPath);");
  });
});

describe("38.1: a backup brings back a design deleted on the server", () => {
  it("working copies of server files alone count only while the files are on the server", () => {
    const restore = slice(page, "const restoreBackup = useCallback(", "const restoreBackupFromFolder");
    expect(restore).toContain("fetch(`${SHARED_PROJECTS_ENDPOINT}?all=1`");
    expect(restore).toContain("if (!goneFromServer && backupDesignAlreadyThere(projects,");
    // An older server lists only the top folder: then nothing is concluded from the list.
    expect(restore).toContain("!Array.isArray(payload.emptyFolders) || payload.truncated) return null;");
  });
});

describe("38.2: names as the server takes them", () => {
  const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
  let storeRoot = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[ENV];
    storeRoot = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-ag35h-"));
    process.env[ENV] = storeRoot;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[ENV];
    else process.env[ENV] = previous;
    await fs.rm(storeRoot, { recursive: true, force: true });
  });

  it("a save answers with the file's name, as store.php and the listing do", async () => {
    const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
    const bytes = await exportLylProject({
      projectId: "p1", projectName: "Name im Paket", createdAt: 1, modifiedAt: 1, shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1,
    });
    const form = new FormData();
    form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer]), "Datei.lyl");
    form.append("thumbnail", new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])]), "Datei.lyl.png");
    const response = await POST(new Request("http://localhost/api/shared-projects?fileName=Datei.lyl", { method: "POST", headers: new Headers({ Origin: "http://localhost" }), body: form }));
    expect(response.status).toBe(201);
    const payload = await response.json() as { project: { name: string; fileName: string } };
    expect(payload.project).toMatchObject({ fileName: "Datei.lyl", name: "Datei" });
  });

  it("custom shape file names drop dots and spaces in front and a space left by the cut", () => {
    expect(customShapeFileName(". Halter")).toBe("Halter.lyl");
    expect(customShapeFileName(`${"a".repeat(99)} b`)).toBe(`${"a".repeat(99)}.lyl`);
    expect(customShapeFileName("Halter v2")).toBe("Halter v2.lyl");
    expect(customShapeFileName("...")).toBe("Shape.lyl");
  });
});

describe("32, 38.3: custom shapes in the History view and placed by MCP", () => {
  it("inserting is refused before the package is read", () => {
    const insert = slice(customShapes, "const insertMyShape = useCallback(", "const insertDesignFile");
    expect(insert.indexOf("if (historyViewStateRef.current) throw")).toBeLessThan(insert.indexOf("readCustomShapePackage(id)"));
  });

  it("a coordinate left out stays at the spot a new shape lands", () => {
    const mcp = slice(customShapes, "if (action === \"delete_custom_shape\") {", "return { objects:");
    expect(mcp).toContain("x: number(params.x, base.x)");
    expect(mcp).toContain("z: number(params.z, base.z)");
  });
});
