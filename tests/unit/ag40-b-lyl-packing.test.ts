import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject, withLylProjectName, withLylThumbnail } from "@/lib/lylProject";
import { projectAttachmentFromBytes } from "@/lib/projectAttachments";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { ProjectAttachment, WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 40, points 3 and 26: a large B-rep text is no longer held as bytes beside the text between saves,
 * and a package written again with a picture or a new name keeps the files it stored without deflate so. What the
 * packages hold must come back exactly as before.
 */

const box = (id: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#12a4cc", x, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides,
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3, 4]);
const PDF = new TextEncoder().encode(`%PDF-1.7\n${"stream ".repeat(4000)}\n%%EOF\n`);

function compressionMethods(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const methods: Record<string, number> = {};
  for (let offset = 0; offset + 46 <= bytes.length; offset++) {
    if (view.getUint32(offset, true) !== 0x02014b50) continue;
    const nameLength = view.getUint16(offset + 28, true);
    methods[strFromU8(bytes.subarray(offset + 46, offset + 46 + nameLength))] = view.getUint16(offset + 10, true);
  }
  return methods;
}

/** Every file of a package as text of its bytes, for comparing what two packages hold. */
function contents(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  return Object.fromEntries(Object.entries(files).map(([name, data]) => [name, Array.from(data).join(",")]));
}

async function exported(shapes: WorkplaneShape[], attachments?: ProjectAttachment[]) {
  return exportLylProject({
    projectId: "design-40",
    projectName: "Round 40",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history: shapes.map((_, index) => editorHistoryEntry(shapes.slice(0, index + 1), [], [], undefined, 1_700_000_000_000 + index)),
    historyIndex: shapes.length - 1,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
    ...(attachments ? { attachments } : {}),
  });
}

describe("Antigravity round 40, fork B: .lyl packing", () => {
  it("writes and reads a large B-rep text the same on the first and a later save", async () => {
    forgetProjectPackingCaches();
    // Over 2 MB, so its payload is kept as a lazy file: the bytes are made again from the text when needed.
    const brep = `DBRep_DrawableShape\n${"CASCADE Topology V3, (c) Open Cascade\n".repeat(80_000)}`;
    expect(brep.length).toBeGreaterThan(2 * 1024 * 1024);
    const shapes = [box("a", 0), box("b", 30, { cadBrep: brep }), box("c", 60)];
    const first = await exported(shapes);
    const second = await exported(shapes);
    expect(contents(second)).toEqual(contents(first));
    forgetProjectPackingCaches();
    const fresh = await exported(shapes);
    expect(contents(fresh)).toEqual(contents(first));
    const restored = await importLylProject(second);
    expect(restored.shapes.find((shape) => shape.id === "b")?.cadBrep).toBe(brep);
    expect(restored.history.map((entry) => entry.shapes.find((shape) => shape.id === "b")?.cadBrep ?? null)).toEqual([null, brep, brep]);
  }, 60_000);

  it("keeps an attached PDF stored and every file the same when the picture goes in", async () => {
    const pdf = await projectAttachmentFromBytes("manual.pdf", PDF, "attachment-pdf");
    const original = await exported([box("a", 0)], [pdf]);
    const storedBefore = Object.entries(compressionMethods(original)).filter(([, method]) => method === 0).map(([name]) => name);
    expect(storedBefore.length).toBe(1);
    const withPicture = await withLylThumbnail(original, PNG);
    const methods = compressionMethods(withPicture);
    expect(methods[storedBefore[0]]).toBe(0);
    expect(methods["project.json"]).toBe(8);
    const expected = { ...contents(original) };
    const files = contents(withPicture);
    const picture = Object.keys(files).find((name) => !(name in expected));
    expect(picture).toBeDefined();
    expect(files[picture as string]).toBe(Array.from(PNG).join(","));
    delete files[picture as string];
    expect(files).toEqual(expected);
    const restored = await importLylProject(withPicture);
    expect(Array.from(restored.attachments?.[0]?.bytes ?? [])).toEqual(Array.from(PDF));
  });

  it("keeps an attached PDF stored when the name changes, and only project.json changes", async () => {
    const pdf = await projectAttachmentFromBytes("manual.pdf", PDF, "attachment-pdf");
    const original = await exported([box("a", 0)], [pdf]);
    const renamed = await withLylProjectName(original, "Another name");
    const before = compressionMethods(original);
    const after = compressionMethods(renamed);
    expect(after).toEqual(before);
    const a = contents(original);
    const b = contents(renamed);
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
    for (const name of Object.keys(a)) if (name !== "project.json") expect(b[name]).toBe(a[name]);
    const restored = await importLylProject(renamed);
    expect(restored.projectName).toBe("Another name");
    expect(Array.from(restored.attachments?.[0]?.bytes ?? [])).toEqual(Array.from(PDF));
  });
});
