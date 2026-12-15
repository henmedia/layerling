import { readFileSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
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
  return (await response.json() as { project: { fileName: string; path: string; revision: string; thumbnailUrl?: string; name: string; updatedAt: number; size: number } }).project;
}

function get(url: string) {
  return GET(new Request(`http://localhost${url}`));
}

async function etagOf(fileName: string, folder = "") {
  const query = new URLSearchParams({ fileName });
  if (folder) query.set("path", folder);
  const response = await get(`${ENDPOINT}?${query.toString()}`);
  return response.headers.get("etag")!.replace(/^W\//, "").replace(/^"|"$/g, "");
}

describe("audit gp4-01: a server design's picture is asked for at the revision the server answered, not the card's or the binding's", () => {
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

  it("finds the picture after a save of the working copy that the card was listed before", async () => {
    const card = await upload("fileName=Box.lyl", 5);
    expect(card.thumbnailUrl).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const saved = await upload("fileName=Box.lyl", 7, { "If-Match": `"${card.revision}"` });
    expect(saved.revision).not.toBe(card.revision);
    // The card's own address is refused now: that is what the description dialog sent up as "no picture".
    expect((await get(card.thumbnailUrl!)).status).toBe(404);
    const read = await etagOf("Box.lyl");
    expect(read).toBe(saved.revision);
    const picture = await get(sharedProjectThumbnailUrl(ENDPOINT, { fileName: "Box.lyl", path: "", revision: read }));
    expect(picture.status).toBe(200);
    expect(picture.headers.get("content-type")).toBe("image/png");
  });

  it("finds the picture when the working copy's binding is older than the card (saved from another computer)", async () => {
    const older = await upload("fileName=Box.lyl", 5);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const card = await upload("fileName=Box.lyl", 7, { "If-Match": `"${older.revision}"` });
    // The binding's revision is gone from the server; the address built from it would be a 404 as well.
    expect((await get(sharedProjectThumbnailUrl(ENDPOINT, { fileName: "Box.lyl", path: "", revision: older.revision }))).status).toBe(404);
    const read = await etagOf("Box.lyl");
    expect(read).toBe(card.revision);
    expect((await get(sharedProjectThumbnailUrl(ENDPOINT, { fileName: "Box.lyl", path: "", revision: read }))).status).toBe(200);
  });

  it("is built so by the start page: the description save and taking a design into the browser use the revision read", () => {
    const page = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const save = page.slice(page.indexOf("const saveSharedDescription = useCallback("), page.indexOf("const deleteSharedProjectsInTurn = useCallback("));
    expect(save).toContain("projectThumbnailBlob(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName: live.fileName, path: where, revision: loaded.revision }))");
    expect(save).not.toContain("projectThumbnailBlob(sharedProject.thumbnailUrl)");
    expect(save).not.toContain("projectThumbnailBlob(live.thumbnailUrl)");
    const take = page.slice(page.indexOf("const takeSharedProjectIntoBrowser = useCallback("), page.indexOf("const saveActiveProjectToShared = useCallback("));
    expect(take).toContain("projectThumbnailDataUrl(sharedProjectThumbnailUrl(SHARED_PROJECTS_ENDPOINT, { fileName, path: where, revision }))");
    expect(take).not.toContain("projectThumbnailDataUrl(live.thumbnailUrl)");
  });

  it("builds the address both servers list a picture under", () => {
    const query = new URL(sharedProjectThumbnailUrl(ENDPOINT, { fileName: "Lid.lyl", path: "Parts", revision: "a-1" }), "http://localhost").searchParams;
    expect(query.get("fileName")).toBe("Lid.lyl");
    expect(query.get("path")).toBe("Parts");
    expect(query.get("v")).toBe("a-1");
    expect(query.get("thumbnail")).toBe("1");
    expect(sharedProjectThumbnailUrl(ENDPOINT, { fileName: "Box.lyl", revision: "b-2" })).toBe(`${ENDPOINT}?fileName=Box.lyl&thumbnail=1&v=b-2`);
  });
});
