import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject, inspectLylProjectPackage } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A package another program has packed again may hold names that are not marked as UTF-8. The browser reads such a name
 * as Latin-1; the server read it as UTF-8 only and refused an upload the browser opens. It now takes both readings, so
 * nothing it took before is refused.
 */

const mesh = {
  format: "stl", positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 0, 10, 0, 10, 0],
  normals: new Array(36).fill(0), baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 4,
};
const shape = { id: "m-1", name: "Mesh", kind: "mesh", x: 0, y: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, color: "#d84a3a", importedMesh: mesh } as unknown as WorkplaneShape;

/** The package with one file of it renamed, inside project.json as well; `nameBytes` goes into the ZIP as it is. */
async function repacked(newPath: string, nameBytes: Uint8Array, utf8Flag: boolean) {
  const bytes = await exportLylProject({ projectId: "p1", projectName: "Mesh", createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1), shapes: [shape], history: [], historyIndex: 0, assets: [], compressionLevel: 1 });
  const files = unzipSync(bytes);
  const old = Object.keys(files).find((name) => name !== "project.json")!;
  // An ASCII name of the same length stands in for the new one until the bytes are put in.
  const stand = "q".repeat(nameBytes.length);
  const json = strFromU8(files["project.json"]).split(JSON.stringify(old)).join(JSON.stringify(newPath));
  const zip = zipSync({ "project.json": strToU8(json), [stand]: files[old] });
  const view = new DataView(zip.buffer);
  const wanted = strToU8(stand);
  for (let at = 0; at + wanted.length <= zip.length; at += 1) {
    if (!wanted.every((byte, index) => zip[at + index] === byte)) continue;
    zip.set(nameBytes, at);
    const flags = view.getUint32(at - 46, true) === 0x02014b50 ? at - 46 + 8 : at - 30 + 6;
    view.setUint16(flags, utf8Flag ? 2048 : 0, true);
  }
  return zip;
}

/** Two files whose unmarked names read alike, one as UTF-8 and one as Latin-1; `project.json` means the second. */
async function twins(realFirst: boolean) {
  const bytes = await exportLylProject({ projectId: "p1", projectName: "Mesh", createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1), shapes: [shape], history: [], historyIndex: 0, assets: [], compressionLevel: 1 });
  const files = unzipSync(bytes);
  const old = Object.keys(files).find((name) => name !== "project.json")!;
  const json = strToU8(strFromU8(files["project.json"]).split(JSON.stringify(old)).join(JSON.stringify("assets/\u00e9.bin")));
  const names: Record<string, number[]> = { "assets/QQ.bin": [0xc3, 0xa9], "assets/W.bin": [0xe9] };
  const other = strToU8("another file");
  const zip = zipSync({ "project.json": json, ...(realFirst ? { "assets/W.bin": files[old], "assets/QQ.bin": other } : { "assets/QQ.bin": other, "assets/W.bin": files[old] }) });
  for (const [stand, letters] of Object.entries(names)) {
    const wanted = strToU8(stand);
    for (let at = 0; at + wanted.length <= zip.length; at += 1) if (wanted.every((byte, index) => zip[at + index] === byte)) zip.set(letters, at + "assets/".length);
  }
  return zip;
}

const opens = (work: Promise<unknown>) => work.then(() => true, () => false);

describe("gp33-16: file names in a .lyl that are not UTF-8", () => {
  it("takes on the server what the browser opens", async () => {
    const latin = await repacked("assets/\u00e9.bin", new Uint8Array([...strToU8("assets/"), 0xe9, ...strToU8(".bin")]), false);
    expect(await opens(importLylProject(latin))).toBe(true);
    await expect(inspectLylProjectPackage(latin, { bounded: true })).resolves.toMatchObject({ projectName: "Mesh" });
  });

  it("takes of two names that read alike the one the browser takes, whichever comes first", async () => {
    for (const realFirst of [true, false]) {
      const zip = await twins(realFirst);
      expect([realFirst, await opens(importLylProject(zip))]).toEqual([realFirst, true]);
      expect([realFirst, await opens(inspectLylProjectPackage(zip, { bounded: true }))]).toEqual([realFirst, true]);
    }
  });

  it("still takes on the server what it took before", async () => {
    const utf8 = strToU8("assets/\u00e9.bin");
    for (const flag of [true, false]) {
      await expect(inspectLylProjectPackage(await repacked("assets/\u00e9.bin", utf8, flag), { bounded: true })).resolves.toMatchObject({ projectName: "Mesh" });
    }
    expect(await opens(importLylProject(await repacked("assets/\u00e9.bin", utf8, true)))).toBe(true);
  });
});
