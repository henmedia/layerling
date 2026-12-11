import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, extra: Partial<WorkplaneShape> = {}) {
  return {
    id,
    name: "Box",
    kind: "box",
    x: 0,
    y: 0,
    z: 0,
    size: 20,
    width: 20,
    depth: 10,
    height: 5,
    rotation: 0,
    color: "#d84a3a",
    ...extra,
  } as WorkplaneShape;
}

const KEPT_NOTE = { id: "note-1", text: "keep", x: 0, y: 0, z: 0 };

async function packageWithHistory(states: WorkplaneShape[][], historyIndex: number) {
  return exportLylProject({
    projectId: "design-1",
    projectName: "Lantern",
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 2),
    shapes: states[historyIndex],
    notes: [KEPT_NOTE],
    history: states.map((shapes, index) => editorHistoryEntry(shapes, [], index === historyIndex ? [KEPT_NOTE] : [])),
    historyIndex,
    assets: [],
    compressionLevel: 1,
  });
}

/** The package with the bytes of every B-Rep only an earlier state uses broken, as if they had gone bad. */
function breakEarlierBreps(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  const scene = document.states.find((state) => state.id === document.sceneStateId);
  const used = new Set(scene?.nodes.map((node) => node.cadBrepAssetId).filter(Boolean));
  const broken = document.assets.filter((asset) => asset.kind === "brep" && !used.has(asset.id));
  broken.forEach((asset) => {
    files[asset.path] = strToU8("x".repeat(files[asset.path].byteLength));
  });
  return { bytes: zipSync(files), broken: broken.length };
}

describe("opening a design with its current state only (#1157)", () => {
  it("leaves the earlier states unread, so a broken one no longer stops the design from opening", async () => {
    const earlier = [box("box-1", { cadBrep: "DBRep_DrawableShape earlier body" })];
    const current = [box("box-1", { width: 40, cadBrep: "DBRep_DrawableShape current body" })];
    const { bytes, broken } = breakEarlierBreps(await packageWithHistory([earlier, current], 1));
    expect(broken).toBe(1);

    await expect(importLylProject(bytes)).rejects.toThrow("integrity check");

    const restored = await importLylProject(bytes, { currentStateOnly: true });
    expect(restored.history).toHaveLength(1);
    expect(restored.historyIndex).toBe(0);
    expect(restored.shapes.map((shape) => [shape.id, shape.width, shape.cadBrep])).toEqual([["box-1", 40, "DBRep_DrawableShape current body"]]);
    expect(restored.notes.map((note) => note.text)).toEqual(["keep"]);
    expect(restored.projectName).toBe("Lantern");
  });

  it("takes the state the design stood at, also after Undo", async () => {
    const first = [box("box-1")];
    const second = [box("box-1"), box("box-2", { x: 30 })];
    const restored = await importLylProject(await packageWithHistory([first, second], 0), { currentStateOnly: true });
    expect(restored.history).toHaveLength(1);
    expect(restored.shapes.map((shape) => shape.id)).toEqual(["box-1"]);
  });

  it("reads a design without earlier states the same as a whole import", async () => {
    const saved = await packageWithHistory([[box("box-1", { height: 7 })]], 0);
    const whole = await importLylProject(saved);
    const cut = await importLylProject(saved, { currentStateOnly: true });
    expect(cut.shapes).toEqual(whole.shapes);
    expect(cut.history).toHaveLength(1);
  });

  /** The package with files added to it that only the history would hold, each claiming `claimed` bytes once unpacked. */
  function withHeavyHistoryFiles(bytes: Uint8Array, count: number, claimed: number) {
    const files = unzipSync(bytes);
    for (let index = 0; index < count; index += 1) files[`assets/history-${index}.bin`] = strToU8("old state");
    const packed = zipSync(files);
    const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
    // The central directory says how big each file is once unpacked: let the added ones claim a lot.
    let eocd = packed.byteLength - 22;
    while (view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    let offset = view.getUint32(eocd + 16, true);
    for (let entry = 0; entry < view.getUint16(eocd + 10, true); entry += 1) {
      const nameLength = view.getUint16(offset + 28, true);
      const name = strFromU8(packed.subarray(offset + 46, offset + 46 + nameLength));
      if (name.startsWith("assets/history-")) view.setUint32(offset + 24, claimed, true);
      offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    }
    return packed;
  }

  it("counts only the files it unpacks against the 1 GB limit, so a long history no longer stops it (#2626)", async () => {
    const saved = await packageWithHistory([[box("box-1")], [box("box-1", { width: 40 })]], 1);
    // Five history files of 250 MB each: 1.25 GB once unpacked, none of them below the limit of a single file.
    const heavy = withHeavyHistoryFiles(saved, 5, 250 * 1024 * 1024);

    await expect(importLylProject(heavy)).rejects.toThrow("1 GB safety limit");

    const restored = await importLylProject(heavy, { currentStateOnly: true });
    expect(restored.shapes.map((shape) => [shape.id, shape.width])).toEqual([["box-1", 40]]);
    expect(restored.history).toHaveLength(1);
  });

  it("counts a file whose name is not ASCII and has no UTF-8 flag under the name it is unpacked by (#2626, Antigravity round 1)", async () => {
    const saved = await packageWithHistory([[box("box-1")]], 0);
    const files = unzipSync(saved);
    const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    // Five used files with a name of letters outside ASCII, which the directory says are 250 MB each.
    const names = [0, 1, 2, 3, 4].map((index) => `assets/\u00e9-${index}.bin`);
    // The design names them as unzipArchive reads them from a directory without the UTF-8 flag: as Latin-1.
    const read = (name: string) => strFromU8(strToU8(name), true);
    document.assets.push(...names.map((name, index) => ({ id: `big-${index}`, path: read(name), kind: "mesh", mimeType: "application/octet-stream" }) as never));
    const scene = document.states.find((state) => state.id === document.sceneStateId)!;
    (scene as unknown as { extra: string[] }).extra = names.map((_, index) => `big-${index}`);
    files["project.json"] = strToU8(JSON.stringify(document));
    names.forEach((name) => { files[name] = strToU8("x"); });
    const packed = zipSync(files);
    const view = new DataView(packed.buffer, packed.byteOffset, packed.byteLength);
    let eocd = packed.byteLength - 22;
    while (view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    let offset = view.getUint32(eocd + 16, true);
    for (let entry = 0; entry < view.getUint16(eocd + 10, true); entry += 1) {
      const nameLength = view.getUint16(offset + 28, true);
      const name = strFromU8(packed.subarray(offset + 46, offset + 46 + nameLength));
      if (name.startsWith("assets/") && name.includes("-") && !name.includes("history")) {
        // Written as Latin-1 bytes without the UTF-8 flag, as an old packer would.
        view.setUint16(offset + 8, view.getUint16(offset + 8, true) & ~2048, true);
        view.setUint32(offset + 24, 250 * 1024 * 1024, true);
      }
      offset += 46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    }
    await expect(importLylProject(packed, { currentStateOnly: true })).rejects.toThrow("1 GB safety limit");
  });
});
