import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";

/*
 * Files in a ZIP whose names hold umlauts. Windows Explorer writes such a name in the DOS code page and macOS in UTF-8, both
 * without the mark that says which: "Gehäuse.stl" came in as "Geh\u0084use" from the one and as "GehaÌ\u0088use" from the other.
 */

const OBJ = "v 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 10\nusemtl Material\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 3 1 4\n";

/** A ZIP whose names are the given bytes, unmarked as those programs leave them. */
function zipOf(files: Array<[string | number[], string]>) {
  const names = files.map(([name]) => (typeof name === "string" ? [...strToU8(name)] : name));
  const zip = zipSync(Object.fromEntries(files.map(([, text], index) => [`${index}`.padEnd(names[index].length, "~"), strToU8(text)])));
  names.forEach((bytes, index) => {
    const placeholder = [...strToU8(`${index}`.padEnd(bytes.length, "~"))];
    for (let at = 0; at + placeholder.length <= zip.length; at += 1) {
      if (placeholder.every((byte, offset) => zip[at + offset] === byte)) zip.set(bytes, at);
    }
  });
  return new File([zip as BlobPart], "parts.zip");
}
const names = async (file: File) => (await importModelFiles([file]))!.shapes.map((shape) => shape.name);
const ascii = (text: string) => [...strToU8(text)];

describe("names in a ZIP without the UTF-8 mark (audit gp34-78)", () => {
  it("from Windows Explorer keep their umlauts", async () => {
    // As Windows 11 wrote "Gehäuse Tür.stl" on a German PC: 47 65 68 84 75 73 65 20 54 81 72.
    expect(await names(zipOf([[[...ascii("Geh"), 0x84, ...ascii("use T"), 0x81, ...ascii("r.obj")], OBJ], [[...ascii("Gr"), 0x94, 0xe1, ...ascii("e "), 0x8e, 0x99, 0x9a, ...ascii(".obj")], OBJ]])))
      .toEqual(["Gehäuse Tür", "Größe ÄÖÜ"]);
  });

  it("from a Mac keep theirs, and the .mtl beside the model is found", async () => {
    // A Mac writes the letter and its dots apart; the OBJ names the file with the one letter.
    const zip = zipOf([
      ["Tu\u0308r.obj", `mtllib Tür.mtl\n${OBJ}`], ["Tu\u0308r.mtl", "newmtl Material\nKd 1 0 0\n"], ["箱.obj", OBJ], ["z.mtl", "newmtl Material\nKd 0 0 1\n"],
    ]);
    const { shapes } = (await importModelFiles([zip]))!;
    expect(shapes.map((shape) => [shape.name.normalize("NFC"), shape.color])).toEqual([["Tür", "#ff0000"], ["箱", "#0000ff"]]);
  });

  it("marked as UTF-8 stay as they were", async () => {
    expect(await names(new File([zipSync({ "Käse é.obj": strToU8(OBJ), "plain.obj": strToU8(OBJ) }) as BlobPart], "a.zip"))).toEqual(["Käse é", "plain"]);
  });
});
