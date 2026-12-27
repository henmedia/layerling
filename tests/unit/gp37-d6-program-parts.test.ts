import { readFileSync } from "node:fs";
import manifoldModule from "manifold-3d";
import { afterEach, describe, expect, it, vi } from "vitest";

/*
 * gp37 D6.3: parts of the program that load when they are used. A file of the program damaged in this browser is
 * replaced only where the loading goes through loadRepairing (lib/programFileRepair.ts); past it a drawing, a design with
 * a mesh built again from its file, or a backup failed for good. Neither way loads the page anew.
 */
const read = (path: string) => readFileSync(`apps/web/src/${path}`, "utf8");
const loose = (source: string) => source.replaceAll(/typeof import\("[^"]+"\)/g, "").split("\n").flatMap((line) => {
  const rest = line.replaceAll(/(?:loadRepairing|loadProgramPart|lazyPanel)(?:<[^(]*>)?\(\(\) => import\("[^"]+"\)/g, "");
  return /\bimport\("/.test(rest) ? [line.trim()] : [];
});

describe("gp37 D6.3: parts of the program loaded when they are used", () => {
  it.each([
    "lib/lylProject.ts", "lib/backupDownload.ts", "lib/myShapes.ts", "lib/customFonts.ts", "lib/serverDescription.ts",
    "lib/fileBackups.ts", "lib/announcements.ts", "lib/modelImport.ts", "components/workplane/ShapeInspector.tsx",
  ])("%s: every one comes through loadRepairing", (path) => {
    expect(loose(read(path))).toEqual([]);
  });

  it("the drawing's parts in the editor come through loadProgramPart", () => {
    expect(loose(read("components/LayerlingEditor.tsx")).filter((line) => /drawing/i.test(line))).toEqual([]);
  });

  it("the import and export of files: all but what is loaded with them already", () => {
    // editorBooleans is part of this file as well, and a kernel that broke is loaded.
    expect(loose(read("lib/geometryWorker.ts")).filter((line) => !line.includes('import("@/lib/editorBooleans")'))).toEqual([]);
    expect(loose(read("lib/stepFileImport.ts")).filter((line) => !line.includes(".dropOcctKernel()"))).toEqual([]);
    // The kernel's own script lies beside the program (webpackIgnore) and is asked for anew at the next use.
    expect(loose(read("lib/brepKernel.ts")).filter((line) => !line.includes('import("occt-wasm")'))).toEqual([]);
  });

  it("neither way loads the page anew", () => {
    for (const path of ["lib/programFileRepair.ts", "lib/lazyPanel.tsx"]) expect(read(path)).not.toMatch(/location\.(reload|assign|replace|href\s*=)/);
  });
});

describe("gp37 D6.3: a part that does not come at the first request", () => {
  afterEach(() => {
    for (const part of ["opentype.js", "@/lib/stepAssemblyImport", "@/lib/stepImport", "@/lib/boundedUnzip", "@/lib/announcements.json", "@/lib/stepExport"]) vi.doUnmock(part);
    vi.resetModules();
  });

  it("is asked for again, and the font chosen is read after all", async () => {
    let asked = 0;
    vi.resetModules();
    vi.doMock("opentype.js", async (original) => {
      asked += 1;
      if (asked === 1) throw new Error("Loading chunk 7 failed.");
      return original<object>();
    });
    const runtime = await manifoldModule();
    runtime.setup();
    const { typefaceFromFontFile } = await import("@/lib/customFonts");
    const file = readFileSync("apps/web/src/fonts/three/ttf/kenpixel.ttf");
    const typeface = await typefaceFromFontFile(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer, "kenpixel.ttf", runtime);
    expect(asked).toBe(2);
    expect(Object.keys(typeface.data.glyphs as object).length).toBeGreaterThan(50);
  });

  /** The part fails to load `times` times and then comes; tells how often it was asked for. */
  function comesLate(part: string, times: number, answer: (original: () => Promise<object>) => object | Promise<object>) {
    const count = { asked: 0 };
    vi.resetModules();
    vi.doMock(part, async (original) => {
      count.asked += 1;
      if (count.asked <= times) throw new Error("Loading chunk 7 failed.");
      return answer(original as () => Promise<object>);
    });
    return count;
  }

  it("is asked for again, and a STEP file is read after all", async () => {
    const parts = { shapes: [{ id: "a" }, { id: "b" }], assembly: true };
    const count = comesLate("@/lib/stepAssemblyImport", 1, () => ({ importedStepFileWithXcaf: async () => parts }));
    vi.doMock("@/lib/stepImport", () => ({ importedShapeFromStep: async () => ({ id: "whole" }) }));
    const { importedShapesFromStepFile } = await import("@/lib/stepFileImport");
    expect(await importedShapesFromStepFile("assembly.step", new ArrayBuffer(4))).toEqual(parts);
    expect(count.asked).toBe(2);
  });

  it("is asked for again, and a backup keeps its picture", async () => {
    const { zipSync } = await import("fflate");
    const count = comesLate("@/lib/boundedUnzip", 1, (original) => original());
    const { thumbnailOfPackage } = await import("@/lib/fileBackups");
    const { LYL_THUMBNAIL_FILE } = await import("@/lib/lylConstants");
    expect(await thumbnailOfPackage(zipSync({ [LYL_THUMBNAIL_FILE]: new Uint8Array([1, 2, 3]) }))).toBe("data:image/png;base64,AQID");
    expect(count.asked).toBe(2);
  });

  it("is asked for again for the announcements built in; one that stays away is told, after two requests", async () => {
    let count = comesLate("@/lib/announcements.json", 1, (original) => original());
    expect(Array.isArray(await (await import("@/lib/announcements")).bundledAnnouncementList())).toBe(true);
    expect(count.asked).toBe(2);
    count = comesLate("@/lib/announcements.json", 9, (original) => original());
    await expect((await import("@/lib/announcements")).bundledAnnouncementList()).rejects.toThrow();
    expect(count.asked).toBe(2);
  });

  it("is asked for again, and a design with a text is written as STEP", async () => {
    const written = { blob: new Blob(["ISO-10303-21;"]), exportedCount: 1, skipped: [] };
    const count = comesLate("@/lib/stepExport", 1, () => ({ exportShapesToStep: async () => written, StepExportEmptyError: class extends Error {} }));
    const { exportShapesToStepOffThread } = await import("@/lib/geometryWorker");
    expect(await exportShapesToStepOffThread([{ id: "t", kind: "text", text: "A" } as never])).toBe(written);
    expect(count.asked).toBe(2);
  }, 60_000);
});
