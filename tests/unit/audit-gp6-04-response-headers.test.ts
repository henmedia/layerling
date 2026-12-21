import { readFileSync } from "node:fs";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getShared, POST as postShared } from "@/app/api/shared-projects/route";
import { GET as getThumb, POST as postThumb, DELETE as deleteThumb } from "@/app/api/project-thumbnail/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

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

describe("audit gp6-04: response headers for private thumbnails and downloads", () => {
  let root = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp6-04-headers-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("marks shared-project thumbnails private and sends nosniff on thumbnails and downloads", async () => {
    const form = new FormData();
    form.set("project", new Blob([await packageBytes("Box")], { type: "application/vnd.layerling.project+zip" }), "Box.lyl");
    form.set("thumbnail", new Blob([TINY_PNG], { type: "image/png" }), "thumbnail.png");
    const saved = await postShared(new Request("http://localhost/api/shared-projects?fileName=Box.lyl", { method: "POST", body: form }));
    expect(saved.status).toBe(201);
    const { project } = (await saved.json()) as { project: { fileName: string; revision: string } };

    const thumbRes = await getShared(new Request(
      `http://localhost/api/shared-projects?fileName=${encodeURIComponent(project.fileName)}&thumbnail=1&v=${encodeURIComponent(project.revision)}`,
    ));
    expect(thumbRes.status).toBe(200);
    expect(thumbRes.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(thumbRes.headers.get("x-content-type-options")).toBe("nosniff");

    const fileRes = await getShared(new Request(
      `http://localhost/api/shared-projects?fileName=${encodeURIComponent(project.fileName)}`,
    ));
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("sends nosniff on project-thumbnail GET responses", async () => {
    const id = `audit_gp6_04_${Date.now()}`;
    const postRes = await postThumb(new Request("http://localhost/api/project-thumbnail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: id, dataUrl: `data:image/png;base64,${TINY_PNG.toString("base64")}` }),
    }));
    expect(postRes.status).toBe(200);
    try {
      const getRes = await getThumb(new Request(`http://localhost/api/project-thumbnail?projectId=${id}`));
      expect(getRes.status).toBe(200);
      expect(getRes.headers.get("x-content-type-options")).toBe("nosniff");
    } finally {
      await deleteThumb(new Request(`http://localhost/api/project-thumbnail?projectId=${id}`, { method: "DELETE" }));
    }
  });

  it("marks thumbnails private and sends nosniff in store.php", () => {
    const php = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    expect(php).not.toContain("public, max-age=31536000, immutable");
    expect(php).toContain("private, max-age=31536000, immutable");
    expect(php).toContain("header('X-Content-Type-Options: nosniff');");
  });
});
