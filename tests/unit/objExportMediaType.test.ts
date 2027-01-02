import { describe, expect, it } from "vitest";
import { exportNameWithoutEnding, projectExportFileName } from "@/lib/exportNames";
import { editorPiece, editorSource } from "./editorPiece";

/** The editor's own lines that hand out a finished STL, 3MF or OBJ. */
const handOut = `const handOut = async (format, bytes) => {
${editorSource('if (format === "stl") {\n          await writeExport(', "// The file is written either way")} };`;

async function handedOut(format: "stl" | "3mf" | "obj") {
  const files: Array<{ fileName: string; blobType: string | null; type: string }> = [];
  const run = editorPiece<(format: string, bytes: Uint8Array) => Promise<void>>(handOut, () => ({
    exportNameWithoutEnding,
    projectExportFileName,
    exportName: "Box",
    THREE_MF_MEDIA_TYPE: "model/3mf",
    writeExport: async (fileName: string, _bytes: Uint8Array, type: string) => { files.push({ fileName, blobType: null, type }); },
    deliver: async (fileName: string, content: Blob, type: string) => { files.push({ fileName, blobType: content.type, type }); },
  }), "handOut")();
  await run(format, new Uint8Array([1]));
  return files;
}

describe("media type of an exported OBJ", () => {
  // As text/plain, Apple devices saved the download as "Box.obj.txt".
  it("goes out as model/obj, not as plain text", async () => {
    expect(await handedOut("obj")).toEqual([{ fileName: "Box.obj", blobType: "model/obj", type: "model/obj" }]);
  });

  it("leaves STL and 3MF with their own types", async () => {
    expect(await handedOut("stl")).toEqual([{ fileName: "Box.stl", blobType: null, type: "model/stl" }]);
    expect(await handedOut("3mf")).toEqual([{ fileName: "Box.3mf", blobType: null, type: "model/3mf" }]);
  });
});
