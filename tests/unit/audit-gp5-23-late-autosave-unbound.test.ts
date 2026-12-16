import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { sharedProjectSaveTarget } from "@/lib/sharedProjectTarget";
import type { WorkplaneShape } from "@/types/layerling";

const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");

function sectionBetween(startMarker: string, endMarker: string) {
  const start = pageSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = pageSource.indexOf(endMarker, start + startMarker.length);
  expect(end).toBeGreaterThan(start);
  return pageSource.slice(start, end);
}

describe("audit gp5-23: late server autosave must not resurrect an unbound or deleted design", () => {
  const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
  let storeRoot = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[ENV];
    storeRoot = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp5-23-"));
    process.env[ENV] = storeRoot;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[ENV];
    else process.env[ENV] = previous;
    await fs.rm(storeRoot, { recursive: true, force: true });
  });

  it("proves that falling through to sharedProjectSaveTarget with binding: undefined and If-None-Match: * resurrects a deleted server file", async () => {
    const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
    const bytes = await exportLylProject({
      projectId: "p1", projectName: "Box", createdAt: 1, modifiedAt: 1, shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1,
    });
    const makeForm = () => {
      const form = new FormData();
      form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer]), "Box.lyl");
      form.append("thumbnail", new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])]), "Box.lyl.png");
      return form;
    };

    // 1. Initial upload on the server
    const created = await POST(new Request("http://localhost/api/shared-projects?fileName=Box.lyl", {
      method: "POST",
      headers: new Headers({ Origin: "http://localhost", "If-None-Match": "*" }),
      body: makeForm(),
    }));
    expect(created.status).toBe(201);
    const { project } = await created.json() as { project: { revision: string } };

    // 2. Take into browser deletes the server copy and sets sharedProject: undefined
    const deleted = await DELETE(new Request("http://localhost/api/shared-projects?fileName=Box.lyl", {
      method: "DELETE",
      headers: new Headers({ Origin: "http://localhost", "If-Match": `"${project.revision}"` }),
    }));
    expect(deleted.status).toBe(200);

    // 3. Without the guard in saveActiveProjectToShared, sharedProjectSaveTarget with binding: undefined
    // returns saveBackToSource: false, causing If-None-Match: * to succeed and recreate Box.lyl!
    const target = sharedProjectSaveTarget({ projectName: "Box", exportName: "Box", binding: undefined, targetFileName: "Box.lyl" });
    expect(target).toEqual({ fileName: "Box.lyl", saveBackToSource: false });
    const resurrected = await POST(new Request(`http://localhost/api/shared-projects?fileName=${target.fileName}`, {
      method: "POST",
      headers: new Headers({ Origin: "http://localhost", "If-None-Match": "*" }),
      body: makeForm(),
    }));
    expect(resurrected.status).toBe(201);
    const listing = await GET(new Request("http://localhost/api/shared-projects"));
    const listed = await listing.json() as { projects: Array<{ fileName: string }> };
    expect(listed.projects.map((p) => p.fileName)).toContain("Box.lyl");
  });

  it("saveActiveProjectToShared aborts with conflict when an automatic save targets a design that is no longer bound to the server", () => {
    const body = sectionBetween("const saveActiveProjectToShared = useCallback(", "const saveExportFileToShared = useCallback(");
    const guardIndex = body.indexOf("if (targetFileName && !detached && !own)");
    const targetIndex = body.indexOf("sharedProjectSaveTarget(");
    expect(guardIndex).toBeGreaterThan(-1);
    expect(guardIndex).toBeLessThan(targetIndex);
    const guardBlock = body.slice(guardIndex, targetIndex);
    expect(guardBlock).toContain("failure.conflict = true;");
    expect(guardBlock).toContain("return undefined;");
  });

  it("removeWorkingCopies updates projectsRef synchronously via updateProjectsNow", () => {
    const body = sectionBetween("const removeWorkingCopies = useCallback(", "const deleteSharedProject = useCallback(");
    expect(body).toContain("updateProjectsNow((current) => current.filter((project) => !projectIds.includes(project.id)));");
    expect(body).not.toContain("setProjects((current) => current.filter((project) => !projectIds.includes(project.id)));");
  });
});
