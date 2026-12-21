import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { strFromU8 } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { pngDataUrl, serverCustomShapesBackupEntries } from "@/lib/backupDownload";
import { exportLylProject, LYL_MEDIA_TYPE } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const ENDPOINT = "/api/shared-projects";
const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const box = { id: "box-1", name: "Clip", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

async function uploadShape(folderPath: string, fileName: string, height: number, options: { headers?: Record<string, string>; withThumbnail?: boolean } = {}) {
  const bytes = await exportLylProject({
    projectId: "s1",
    projectName: fileName.replace(/\.lyl$/i, ""),
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1) + height,
    shapes: [{ ...box, height }],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
  const query = new URLSearchParams({ fileName, path: folderPath });
  const withThumbnail = options.withThumbnail !== false;
  let body: BodyInit;
  if (withThumbnail) {
    const form = new FormData();
    form.append("project", new Blob([bytes.slice().buffer as ArrayBuffer], { type: LYL_MEDIA_TYPE }), fileName);
    form.append("thumbnail", new Blob([PNG_BYTES], { type: "image/png" }), `${fileName}.png`);
    body = form;
  } else {
    body = new Blob([bytes.slice().buffer as ArrayBuffer], { type: LYL_MEDIA_TYPE });
  }
  const response = await POST(new Request(`http://localhost${ENDPOINT}?${query.toString()}`, {
    method: "POST",
    headers: { Origin: "http://localhost", ...options.headers },
    body,
  }));
  return (await response.json() as { project: { fileName: string; path: string; revision: string; thumbnailUrl?: string } }).project;
}

describe("audit gp5-01: serverCustomShapesBackupEntries fetches each custom shape's picture at the revision just downloaded", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp5-01-custom-shape-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("keeps the picture in the backup when a custom shape in a subfolder is saved between listing and its GET", async () => {
    await fs.mkdir(path.join(root, "Custom shapes", "Brackets"), { recursive: true });
    const initial = await uploadShape("Custom shapes/Brackets", "Clip.lyl", 5);
    expect(initial.thumbnailUrl).toBeTruthy();

    let updated = false;
    const requestedUrls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      const response = await GET(new Request(`http://localhost${url}`));
      if (!updated && url.includes("path=Custom+shapes%2FBrackets") && !url.includes("fileName=")) {
        updated = true;
        await new Promise((resolve) => setTimeout(resolve, 20));
        const saved = await uploadShape("Custom shapes/Brackets", "Clip.lyl", 9, { headers: { "If-Match": `"${initial.revision}"` } });
        expect(saved.revision).not.toBe(initial.revision);
        expect((await GET(new Request(`http://localhost${initial.thumbnailUrl!}`))).status).toBe(404);
      }
      return response;
    }));

    const result = await serverCustomShapesBackupEntries();
    expect(result.count).toBe(1);
    expect(result.skipped).toEqual([]);
    const manifestEntry = result.entries.find((entry) => entry.name.endsWith(".json"));
    expect(manifestEntry).toBeDefined();
    const manifest = JSON.parse(strFromU8(manifestEntry!.bytes)) as { shapes: Array<{ name: string; thumbnail: string }> };
    expect(manifest.shapes).toHaveLength(1);
    expect(manifest.shapes[0].thumbnail).toBe(pngDataUrl(PNG_BYTES));
    expect(requestedUrls.some((url) => url.includes("thumbnail=1") && !url.includes(initial.revision))).toBe(true);
  });

  it("picks up a picture added at the top level of Custom shapes between listing and GET", async () => {
    await fs.mkdir(path.join(root, "Custom shapes"), { recursive: true });
    const initial = await uploadShape("Custom shapes", "Peg.lyl", 5, { withThumbnail: false });
    expect(initial.thumbnailUrl).toBeUndefined();

    let updated = false;
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const response = await GET(new Request(`http://localhost${url}`));
      if (!updated && url.includes("path=Custom+shapes") && !url.includes("fileName=")) {
        updated = true;
        await new Promise((resolve) => setTimeout(resolve, 20));
        const saved = await uploadShape("Custom shapes", "Peg.lyl", 9, { headers: { "If-Match": `"${initial.revision}"` }, withThumbnail: true });
        expect(saved.revision).not.toBe(initial.revision);
      }
      return response;
    }));

    const result = await serverCustomShapesBackupEntries();
    expect(result.count).toBe(1);
    const manifestEntry = result.entries.find((entry) => entry.name.endsWith(".json"));
    const manifest = JSON.parse(strFromU8(manifestEntry!.bytes)) as { shapes: Array<{ name: string; thumbnail: string }> };
    expect(manifest.shapes[0].thumbnail).toBe(pngDataUrl(PNG_BYTES));
  });
});
