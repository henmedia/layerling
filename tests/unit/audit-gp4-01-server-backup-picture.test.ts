import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { writeServerBackup } from "@/lib/backupDownload";
import { exportLylProject, LYL_MEDIA_TYPE } from "@/lib/lylProject";
import { sharedProjectThumbnailUrl } from "@/lib/sharedProjectTarget";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const ENDPOINT = "/api/shared-projects";
const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

async function upload(query: string, height: number, headers: Record<string, string> = {}) {
  const bytes = await exportLylProject({
    projectId: "p1",
    projectName: "Box",
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1) + height,
    shapes: [{ ...box, height }],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
  const form = new FormData();
  form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer], { type: LYL_MEDIA_TYPE }), "Box.lyl");
  form.append("thumbnail", new Blob([PNG_BYTES], { type: "image/png" }), "Box.lyl.png");
  const response = await POST(new Request(`http://localhost${ENDPOINT}?${query}`, { method: "POST", headers: { Origin: "http://localhost", ...headers }, body: form }));
  return (await response.json() as { project: { fileName: string; path: string; revision: string; thumbnailUrl?: string } }).project;
}

describe("audit gp4-01: writeServerBackup fetches each design's picture at the revision just downloaded", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp4-01-backup-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("keeps the picture in the backup when a design in a subfolder is saved between ?all=1 and its GET", async () => {
    await fs.mkdir(path.join(root, "Parts"), { recursive: true });
    const initial = await upload("fileName=Box.lyl&path=Parts", 5);
    expect(initial.thumbnailUrl).toBeTruthy();

    let updated = false;
    const requestedUrls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      const response = await GET(new Request(`http://localhost${url}`));
      if (!updated && url.includes("all=1")) {
        updated = true;
        await new Promise((resolve) => setTimeout(resolve, 20));
        const saved = await upload("fileName=Box.lyl&path=Parts", 9, { "If-Match": `"${initial.revision}"` });
        expect(saved.revision).not.toBe(initial.revision);
        // The listed thumbnailUrl from ?all=1 is now stale and returns 404.
        expect((await GET(new Request(`http://localhost${initial.thumbnailUrl!}`))).status).toBe(404);
      }
      return response;
    }));

    const entries = new Map<string, Uint8Array>();
    const writer = {
      add: (name: string, bytes: Uint8Array) => { entries.set(name, bytes); },
      finish: () => new Uint8Array(),
    };

    const result = await writeServerBackup(writer as never, "design", () => undefined);
    expect(result).toEqual({ count: 1, skipped: [], truncated: false });
    expect(entries.has("Folders/Parts/Box.lyl")).toBe(true);
    expect(entries.get("Folders/Parts/Box.png")).toEqual(PNG_BYTES);
    expect(requestedUrls.some((url) => url.includes("thumbnail=1") && !url.includes(initial.revision))).toBe(true);
  });

  it("matches store.php's relative thumbnail_url format at root and in a subfolder", () => {
    expect(sharedProjectThumbnailUrl("store.php", { fileName: "Box.lyl", revision: "a-1" }))
      .toBe("store.php?fileName=Box.lyl&thumbnail=1&v=a-1");
    expect(sharedProjectThumbnailUrl("store.php", { fileName: "Lid.lyl", path: "Parts/Sub", revision: "b-2" }))
      .toBe("store.php?fileName=Lid.lyl&thumbnail=1&v=b-2&path=Parts%2FSub");
  });
});
