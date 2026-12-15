import { readFileSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject, LYL_MEDIA_TYPE } from "@/lib/lylProject";
import { settledSharedCardFields } from "@/lib/sharedProjectTarget";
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
  return (await response.json() as { project: { fileName: string; path: string; revision: string; thumbnailUrl?: string; name: string; updatedAt: number; size: number } }).project;
}

function get(url: string) {
  return GET(new Request(`http://localhost${url}`));
}

describe("audit gp4-01: a settled server card carries the picture address of the file its working copy left", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp4-01-card-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("asks for the picture under the new revision after a save that was still on its way", async () => {
    const card = await upload("fileName=Box.lyl", 5);
    expect(card.thumbnailUrl).toBeTruthy();
    // The working copy's save lands after the card was listed.
    await new Promise((resolve) => setTimeout(resolve, 20));
    const saved = await upload("fileName=Box.lyl", 7, { "If-Match": `"${card.revision}"` });
    expect(saved.revision).not.toBe(card.revision);

    // The card's own address is refused now: that is what the description dialog sent up as "no picture".
    expect((await get(card.thumbnailUrl!)).status).toBe(404);

    const live = settledSharedCardFields(ENDPOINT, card, { fileName: saved.fileName, path: saved.path, revision: saved.revision });
    expect(live.revision).toBe(saved.revision);
    const picture = await get(live.thumbnailUrl!);
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/png");
  });

  it("follows a rename and keeps the card as it is when nothing changed", () => {
    const card = { fileName: "Box.lyl", path: "Parts", name: "Box", revision: "a-1", thumbnailUrl: `${ENDPOINT}?fileName=Box.lyl&thumbnail=1&v=a-1&path=Parts` };
    expect(settledSharedCardFields(ENDPOINT, card, undefined)).toBe(card);
    expect(settledSharedCardFields(ENDPOINT, card, { fileName: "Box.lyl", path: "Parts", revision: "a-1" }).thumbnailUrl).toBe(card.thumbnailUrl);
    const renamed = settledSharedCardFields(ENDPOINT, card, { fileName: "Lid.lyl", path: "Parts", revision: "a-1" });
    const query = new URL(renamed.thumbnailUrl!, "http://localhost").searchParams;
    expect(query.get("fileName")).toBe("Lid.lyl");
    expect(query.get("path")).toBe("Parts");
    expect(query.get("v")).toBe("a-1");
    expect(query.get("thumbnail")).toBe("1");
  });

  it("is what the start page uses, and the description is saved with the picture of the settled file", () => {
    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const settled = page.slice(page.indexOf("const settledSharedCard = async"), page.indexOf("const settledSavesUnder = async"));
    expect(settled).toContain("settledSharedCardFields(SHARED_PROJECTS_ENDPOINT, sharedProject, binding)");
    const save = page.slice(page.indexOf("const saveSharedDescription = useCallback("), page.indexOf("const deleteSharedProjectsInTurn = useCallback("));
    expect(save).toContain("projectThumbnailBlob(live.thumbnailUrl)");
    expect(save).not.toContain("projectThumbnailBlob(sharedProject.thumbnailUrl)");
    expect(save.indexOf("await settledSharedCard(sharedProject)")).toBeLessThan(save.indexOf("projectThumbnailBlob(live.thumbnailUrl)"));
  });
});
