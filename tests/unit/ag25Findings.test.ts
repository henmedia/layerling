import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { COMMAND_KEYWORDS } from "@/lib/commandKeywords";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import { FOLDING_HANDLE_DEFAULTS } from "@/lib/foldingHandle";
import { foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { guideHref } from "@/lib/guideLinks";
import { dropBackupTarget, type LylFileHandle } from "@/lib/lylFileAccess";
import type { FoldingHandleSettings } from "@/types/layerling";

// Antigravity round 25.

describe("a backup picked to replace an older one (finding 1)", () => {
  it("keeps the older backup when the new one fails or has nothing in it", async () => {
    const remove = vi.fn(async () => undefined);
    const older: LylFileHandle = {
      name: "layerling-backup.zip",
      getFile: async () => new File([new Uint8Array([1, 2, 3])], "layerling-backup.zip"),
      createWritable: async () => { throw new Error("not written here"); },
      remove,
    };
    await dropBackupTarget({ fileName: older.name, handle: older });
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("DXF files with blank lines after the end mark (finding 6)", () => {
  it("reads the drawing and leaves what follows EOF", () => {
    const text = readFileSync(join(__dirname, "../fixtures/dxf", "plate-lines-arcs-r12.dxf"), "utf8");
    expect(text.trimEnd().endsWith("EOF")).toBe(true);
    const plain = sketchProfileFromDxf(text);
    const padded = sketchProfileFromDxf(`${text.trimEnd()}\r\n\r\n\r\n\r\n`);
    expect(padded.profile.segments.length).toBe(plain.profile.segments.length);
    expect(padded.profile.points.length).toBe(plain.profile.points.length);
  });
});

describe("a mirrored folding handle made again (finding 5)", () => {
  it("stays mirrored and grows away from its pins as the mirror has it", () => {
    const old = { ...foldingHandleShape(FOLDING_HANDLE_DEFAULTS), id: "handle-1", x: 30, z: -12, elevation: 5, mirrorZ: true };
    const longer: FoldingHandleSettings = { ...FOLDING_HANDLE_DEFAULTS, reach: 70 };
    const next = regeneratedFoldingHandleShape(old, longer);
    expect(next.mirrorZ).toBe(true);
    expect(next.mirrorX).toBeFalsy();
    // Unmirrored the back (the pins' side) stays; mirrored in z the pins are at the front, and the front stays.
    expect(next.z + next.depth! / 2).toBeCloseTo(old.z + old.depth! / 2, 6);
    expect(next.depth!).toBeGreaterThan(old.depth!);
  });
});

describe("the slovenian chapter with everything at a glance (finding 13)", () => {
  it("links to the page the guide builds", () => {
    expect(guideHref("sl", "features")).toBe("/navodila/vse-na-prvi-pogled.html");
  });
});

describe("commands of the palette without words (finding 14)", () => {
  it("has words for every one of them", () => {
    for (const id of ["cableChannel", "mateFaces", "buildPlates", "new-list-folder", "sketch-stroke", "sketch-copy", "sketch-paste", "sketch-duplicate", "sketch-delete", "sketch-undo", "sketch-redo"]) {
      expect(COMMAND_KEYWORDS[id]?.length, id).toBeGreaterThan(0);
    }
  });
});
