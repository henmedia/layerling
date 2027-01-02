import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import * as exportNames from "@/lib/exportNames";
import { editorPiece, editorSource } from "./editorPiece";

type Destination = "download" | "server" | "host";
const piece = `${editorSource("const serverExportReplaceRef = useRef", "/** The view as a picture, from the viewport's own clean capture. */")}
const each = async (format, exportName, destination) => { const plateRun = null; const svgView = "silhouette";
${editorSource('if (!plateRun && buildPlates.exportPlate === "each"', "const source = plateRun ?")} };`;

function stage(
  save: (file: { fileName: string; blob: Blob; overwrite?: boolean }) => Promise<string>,
  contentFor: (name: string) => string = (name) => `solid ${name}\nendsolid`,
) {
  const notices: string[] = [];
  let closed = 0;
  const render = editorPiece<{
    each: (format: string, name: string, destination: Destination) => Promise<void>;
    deliverExportFile: (fileName: string, content: Blob | string, type: string, destination: Destination, overwrite?: boolean) => Promise<string | null>;
  }>(
    piece,
    () => ({
      ...exportNames,
      buildPlates: { exportPlate: "each", count: 2 },
      historyViewStateRef: { current: null },
      geometryAbortRef: { current: null },
      hasSelection: false,
      workspaceSettingsRef: { current: {} },
      shapesRef: { current: [{ id: "a" }] },
      projectName: "Box",
      bedPrinter: null,
      shapesOnPlateFrame: () => [{ id: "a" }],
      isNonSolidShape: () => false,
      plateDisplayLabel: (_w: unknown, index: number) => `Plate ${index + 1}`,
      exportDesignRef: {
        current: async (format: string, name: string, _c: unknown, _v: unknown, _d: unknown, _b: unknown, run: { collect: (name: string, content: string) => Promise<void> }) => {
          const fileName = exportNames.projectExportFileName(name, format as exportNames.ProjectExportFormat);
          await run.collect(fileName, contentFor(name));
        },
      },
      zipSync,
      embedHost: null,
      parentCallbacksRef: { current: { onSaveExportFile: save } },
      downloadBlobFile: async () => undefined,
      visibleExportShapes: () => ({ hiddenNote: "" }),
      setTopPanel: () => { closed += 1; },
      setNotice: (text: string) => { notices.push(text); },
      localizedError: (text: string) => text,
      t: (key: string, values?: Record<string, unknown>) => (values?.name ? `${key}: ${values.name}` : key),
      tPlural: (_n: number, key: string) => key,
    }),
    "{ each, deliverExportFile }",
  );
  const api = render();
  return { ...api, notices, closed: () => closed };
}

describe("audit gp35-49: one file per plate never leaves overwrite armed and never replaces without asking (gp35-29 blocker 3)", () => {
  it("disarms overwrite on mid-loop non-exists failure and reports already-saved plates", async () => {
    const calls: Array<{ fileName: string; overwrite: boolean }> = [];
    let phase = 1;
    const s = stage(async ({ fileName, overwrite }) => {
      calls.push({ fileName, overwrite: Boolean(overwrite) });
      if (phase === 1) throw Object.assign(new Error("exists"), { exists: true });
      if (phase === 2 && fileName.includes("Plate 2")) throw new Error("Disk full");
      return `saved ${fileName}`;
    });

    // Press 1: both exist -> asks to replace both.
    await s.each("stl", "Box", "server");
    expect(s.notices.at(-1)).toContain("export.serverExists: Box - Plate 1.stl, Box - Plate 2.stl");

    // Press 2: Plate 1 succeeds with overwrite:true, Plate 2 fails with 500 ("Disk full").
    phase = 2;
    await s.each("stl", "Box", "server");
    expect(s.closed()).toBe(0);
    expect(s.notices.at(-1)).toContain("saved Box - Plate 1.stl");
    expect(s.notices.at(-1)).toContain("Disk full");

    // Subsequent unrelated export of Plate 1 MUST NOT send overwrite: true!
    phase = 3;
    calls.length = 0;
    await s.deliverExportFile("Box - Plate 1.stl", "solid new\nendsolid", "model/stl", "server");
    expect(calls).toEqual([{ fileName: "Box - Plate 1.stl", overwrite: false }]);
  });

  it("never arms overwrite for a plate the user was not asked to replace", async () => {
    const disk = new Map<string, string>([["Box - Plate 2.stl", "solid mine\nendsolid"]]);
    const calls: Array<{ fileName: string; overwrite: boolean }> = [];
    let plate1Content = "solid v1\nendsolid";
    const s = stage(
      async ({ fileName, blob, overwrite }) => {
        calls.push({ fileName, overwrite: Boolean(overwrite) });
        if (disk.has(fileName) && !overwrite) throw Object.assign(new Error("exists"), { exists: true });
        disk.set(fileName, await blob.text());
        return `saved ${fileName}`;
      },
      (name) => (name.includes("Plate 1") ? plate1Content : `solid ${name}\nendsolid`),
    );

    // Press 1: Plate 1 absent (written), Plate 2 present (refused -> asked).
    await s.each("stl", "Box", "server");
    expect(s.closed()).toBe(0);
    expect(s.notices.at(-1)).toContain("saved Box - Plate 1.stl");
    expect(s.notices.at(-1)).toContain("export.serverExists: Box - Plate 2.stl");

    // A direct export of Plate 1 right now MUST NOT silently overwrite Plate 1 (only Plate 2 was asked!).
    calls.length = 0;
    await expect(s.deliverExportFile("Box - Plate 1.stl", "solid other\nendsolid", "model/stl", "server")).rejects.toThrow("export.serverExists");
    expect(calls).toEqual([{ fileName: "Box - Plate 1.stl", overwrite: false }]);
    expect(disk.get("Box - Plate 1.stl")).toBe("solid v1\nendsolid");

    // Reset to Plate 1 absent, Plate 2 present; test Press 1 followed by Press 2 after editing Plate 1.
    disk.clear();
    disk.set("Box - Plate 2.stl", "solid mine\nendsolid");
    await s.each("stl", "Box", "server");
    plate1Content = "solid v2-edited\nendsolid";
    calls.length = 0;
    await s.each("stl", "Box", "server");
    // Plate 1 was edited since Press 1 -> MUST send overwrite: false and ask before replacing!
    expect(calls.find((c) => c.fileName === "Box - Plate 1.stl")?.overwrite).toBe(false);
    expect(calls.find((c) => c.fileName === "Box - Plate 2.stl")?.overwrite).toBe(true);
    expect(disk.get("Box - Plate 1.stl")).toBe("solid v1\nendsolid");
    expect(s.notices.at(-1)).toContain("export.serverExists: Box - Plate 1.stl");
  });
});
