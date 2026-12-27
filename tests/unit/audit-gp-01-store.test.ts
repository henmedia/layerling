import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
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
    workspace: { units: "mm", width: 200, depth: 200, showGrid: true },
    snapGrid: 1,
    placementElevation: 0,
    compressionLevel: 1,
  });
}

describe("audit gp-01: shared-projects and store.php", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp01-store-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("removes stale thumbnails when a project is overwritten without a thumbnail", async () => {
    const bytes = await packageBytes("Box");
    const form = new FormData();
    form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer]), "Box.lyl");
    form.append("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), "Box.lyl.png");
    const first = await POST(new Request("http://localhost/api/shared-projects?fileName=Box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: form,
    }));
    expect(first.status).toBe(201);
    const firstPayload = await first.json() as { project: { revision: string; thumbnailUrl?: string } };
    expect(firstPayload.project.thumbnailUrl).toBeTruthy();

    // Overwrite with the bare .lyl package (no thumbnail), keeping the same byte size.
    const second = await POST(new Request("http://localhost/api/shared-projects?fileName=Box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${firstPayload.project.revision}"` },
      body: bytes.slice().buffer as ArrayBuffer,
    }));
    expect(second.status).toBe(200);
    const secondPayload = await second.json() as { project: { revision: string; thumbnailUrl?: string } };
    expect(secondPayload.project.thumbnailUrl).toBeUndefined();

    // No stale .png should remain in .thumbnails (even if mtime fell in the same tick or matched by size).
    const thumbs = await fs.readdir(path.join(root, ".thumbnails")).catch(() => [] as string[]);
    expect(thumbs.filter((name) => name.endsWith(".png"))).toEqual([]);

    const listed = await GET(new Request("http://localhost/api/shared-projects"));
    const listedPayload = await listed.json() as { projects: Array<{ fileName: string; thumbnailUrl?: string }> };
    expect(listedPayload.projects[0]?.thumbnailUrl).toBeUndefined();
  });

  it("store.php keeps symlink and thumbnail-cleanup parity with the Node route", async () => {
    const php = await fs.readFile(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    expect(php).toContain("if ($thumbnailWritten && $finalRevision !== $savedRevision)");
    expect(php).toContain("remove_thumbnails($folder, $fileName, $thumbnailWritten ? [$finalRevision, $savedRevision] : []);");
    // classify_store_entry answers null for a link and a junction; what that does to a listing: audit-gp38-09-store-listing.
    expect(php).toMatch(/function folder_contents_count\([\s\S]{0,1500}?\$info = classify_store_entry\([^\n]*\n\s*if \(\$info === null\)/);
    expect(php).toMatch(/function store_designs\([\s\S]{0,1500}?\$info = classify_store_entry\([^\n]*\n\s*if \(\$info === null\)/);
  });
});
