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
  it.each(["lib/lylProject.ts", "lib/backupDownload.ts", "lib/myShapes.ts", "lib/customFonts.ts"])("%s: every one comes through loadRepairing", (path) => {
    expect(loose(read(path))).toEqual([]);
  });

  it("the drawing's parts in the editor come through loadProgramPart", () => {
    expect(loose(read("components/LayerlingEditor.tsx")).filter((line) => /drawing/i.test(line))).toEqual([]);
  });

  it("neither way loads the page anew", () => {
    for (const path of ["lib/programFileRepair.ts", "lib/lazyPanel.tsx"]) expect(read(path)).not.toMatch(/location\.(reload|assign|replace|href\s*=)/);
  });
});

describe("gp37 D6.3: a part that does not come at the first request", () => {
  afterEach(() => {
    vi.doUnmock("opentype.js");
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
});
