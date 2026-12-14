import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { importExtensionSupported } from "@/lib/importExtensions";
import { sourceFormatForFileName } from "@/lib/projectAssets";
import { importExtensionSupported as stlImportExtensionSupported } from "@/lib/stlImport";
import { importModelFiles } from "@/lib/modelImport";

describe("audit gp2-12: extensionless filenames and backslash ZIP entry paths", () => {
  it("rejects extensionless or dotfile names that merely equal a format name", () => {
    for (const bad of ["stl", "obj", "svg", "3mf", "dxf", "step", "stp", ".stl", ".obj", ".svg"]) {
      expect(importExtensionSupported(bad)).toBe(false);
      expect(sourceFormatForFileName(bad)).toBeNull();
      expect(stlImportExtensionSupported(bad)).toBe(false);
    }
    expect(importExtensionSupported("part.stl")).toBe(true);
    expect(sourceFormatForFileName("part.step")).toBe("step");
    expect(stlImportExtensionSupported("part.svg")).toBe(true);
  });

  it("extracts basenames and skips __MACOSX from ZIP entries using Windows backslash separators", async () => {
    const objText = "v 0 0 0\nv 10 0 0\nv 0 10 5\nf 1 2 3\n";
    const mtlText = "newmtl red\nKd 1 0 0\n";
    const archive = zipSync({
      "models\\part.obj": strToU8(`usemtl red\n${objText}`),
      "models\\part.mtl": strToU8(mtlText),
      "__MACOSX\\models\\._part.obj": strToU8("not an obj"),
    });
    const zipFile = new File([archive as BlobPart], "bundle.zip", { type: "application/zip" });
    const result = await importModelFiles([zipFile]);
    expect(result).not.toBeNull();
    expect(result!.failures).toEqual([]);
    expect(result!.importedFileNames).toEqual(["part.obj"]);
    expect(result!.shapes).toHaveLength(1);
    expect(result!.shapes[0].name).toBe("part");
    expect(result!.shapes[0].color).toBe("#ff0000");
  });
});
