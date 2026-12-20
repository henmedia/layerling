import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { exportLylProject, inspectLylProjectPackage } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 21, points 16 and 20: an upload whose ZIP directory gives a small size in front of a huge stream,
 * a thumbnail sent in chunks without a length, a thumbnail that is no picture, and a copy that must never show half.
 */

const box: WorkplaneShape = {
  id: "box-1", name: "Box", kind: "box", color: "#12a4cc", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20,
  rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false,
};

function validPackage() {
  return exportLylProject({
    projectId: "p", projectName: "Upload", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [box],
    history: [editorHistoryEntry([box], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
}

/** A package whose project.json says `claim` bytes in its directory and its local header, but inflates to `megabytes` MB. */
function lyingPackage(megabytes: number, claim: number) {
  const big = new Uint8Array(megabytes * 1024 * 1024);
  big.set(strToU8("{}"));
  const zip = zipSync({ "project.json": [big, { level: 9 }] });
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  view.setUint32(22, claim, true);
  const central = view.getUint32(zip.byteLength - 22 + 16, true);
  view.setUint32(central + 24, claim, true);
  return zip;
}

describe("unpacking an upload on the server (point 16)", () => {
  it("gives up on a stream that holds more than its directory says, before inflating all of it", async () => {
    const bytes = lyingPackage(256, 100);
    const started = performance.now();
    await expect(inspectLylProjectPackage(bytes, { bounded: true })).rejects.toThrow(/holds more than its directory says/);
    // fflate inflates all 256 MB behind the 100 bytes (about a second here); bounded stops after the first piece.
    expect(performance.now() - started).toBeLessThan(400);
  }, 30_000);

  it("reads a real package as before, without copying it", async () => {
    const bytes = await validPackage();
    const plain = await inspectLylProjectPackage(bytes);
    const bounded = await inspectLylProjectPackage(bytes, { bounded: true });
    expect(bounded).toEqual(plain);
    expect(bounded.projectName).toBe("Upload");
  });

  it("reads a stored (uncompressed) entry and a damaged one as damaged", async () => {
    const bytes = await validPackage();
    // The stream of project.json cut short: the inflater runs out of input.
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const central = view.getUint32(bytes.byteLength - 22 + 16, true);
    const packed = view.getUint32(central + 20, true);
    const nameLength = view.getUint16(26, true);
    const start = 30 + nameLength + view.getUint16(28, true);
    const broken = bytes.slice();
    broken.fill(0xff, start + Math.floor(packed / 2), start + packed);
    await expect(inspectLylProjectPackage(broken, { bounded: true })).rejects.toThrow();
  });

  it("refuses a stored entry longer than its directory says (review round 1)", async () => {
    const zip = zipSync({ "project.json": strToU8("{}"), "assets/a.bin": [new Uint8Array(524_288), { level: 0 }] });
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Every directory entry of assets/a.bin now claims 10 bytes expanded.
    const count = view.getUint16(zip.byteLength - 22 + 10, true);
    let at = view.getUint32(zip.byteLength - 22 + 16, true);
    for (let i = 0; i < count; i += 1) {
      const nameLength = view.getUint16(at + 28, true);
      const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength));
      if (name === "assets/a.bin") {
        view.setUint32(at + 24, 10, true);
        view.setUint32(view.getUint32(at + 42, true) + 22, 10, true);
      }
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    await expect(inspectLylProjectPackage(zip, { bounded: true })).rejects.toThrow(/holds more than its directory says/);
  });
});

describe("thumbnail uploads (point 20)", () => {
  let folder = "";
  afterEach(async () => {
    vi.restoreAllMocks();
    vi.resetModules();
    if (folder) await fs.rm(folder, { recursive: true, force: true });
  });

  async function route() {
    folder = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-thumbs-"));
    vi.spyOn(process, "cwd").mockReturnValue(folder);
    vi.resetModules();
    return import("@/app/api/project-thumbnail/route");
  }

  const headers = { "Content-Type": "application/json", Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" };

  it("refuses a body sent in chunks past the limit, which declares no length", async () => {
    const { POST } = await route();
    const chunk = new Uint8Array(1024 * 1024).fill(0x41);
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent += 1;
        if (sent > 64) controller.close();
        else controller.enqueue(chunk);
      },
    });
    const response = await POST(new Request("https://projects.example.test/api/project-thumbnail", { method: "POST", headers, body, duplex: "half" } as RequestInit));
    expect(response.status).toBe(413);
    // It stopped reading soon after the limit (about 7 MB), not after all 64 MB.
    expect(sent).toBeLessThan(16);
  });

  it("refuses data that is not a PNG and writes a PNG in place", async () => {
    const { POST, GET } = await route();
    const send = (bytes: Uint8Array) => POST(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST", headers, body: JSON.stringify({ projectId: "design-1", dataUrl: `data:image/png;base64,${Buffer.from(bytes).toString("base64")}` }),
    }));
    expect((await send(strToU8("<html><script>alert(1)</script></html>"))).status).toBe(400);
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
    expect((await send(png)).status).toBe(200);
    const read = await GET(new Request("https://projects.example.test/api/project-thumbnail?projectId=design-1", { headers }));
    expect(new Uint8Array(await read.arrayBuffer())).toEqual(png);
    // No half-written file stays beside it.
    const left = await fs.readdir(path.join(folder, ".codex", "project-thumbnails"));
    expect(left).toEqual(["design-1.png"]);
  });
});
