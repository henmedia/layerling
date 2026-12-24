import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";

/*
 * Blender calls the material of every new model "Material". Two OBJ files brought in together, each with its own .mtl,
 * both took the colour of the .mtl read last.
 */

const obj = (mtllib: string | null, material = "Material") => `${mtllib ? `mtllib ${mtllib}\n` : ""}o Body\nv 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 10\nusemtl ${material}\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 3 1 4\n`;
const mtl = (kd: string, material = "Material") => `newmtl ${material}\nKd ${kd}\n`;
const RED = "1 0 0", BLUE = "0 0 1", GREEN = "0 1 0";

async function colours(files: File[]) {
  const result = (await importModelFiles(files))!;
  expect(result.failures).toEqual([]);
  return result.shapes.map((shape) => [shape.name, shape.color]);
}

describe("OBJ files brought in together, each with its own .mtl (audit gp34-78)", () => {
  it("each take the colours of the .mtl they name, in any order", async () => {
    const files = [
      new File([obj("cube.mtl")], "cube.obj"), new File([mtl(RED)], "cube.mtl"),
      new File([obj("My lamp.mtl")], "lamp.obj"), new File([mtl(BLUE)], "My Lamp.mtl"),
    ];
    const wanted = [["cube", "#ff0000"], ["lamp", "#0000ff"]];
    expect(await colours(files)).toEqual(wanted);
    expect(await colours([files[3], files[0], files[2], files[1]])).toEqual(wanted);
  });

  it("without a line that names one, the .mtl called like the model counts", async () => {
    expect(await colours([
      new File([obj(null)], "a.obj"), new File([obj("C:\\models\\gone.mtl")], "b.obj"),
      new File([mtl(RED)], "a.mtl"), new File([mtl(BLUE)], "b.mtl"), new File([mtl(GREEN)], "c.mtl"),
    ])).toEqual([["a", "#ff0000"], ["b", "#0000ff"]]);
  });

  it("in a ZIP the .mtl in the model's own folder counts, and two ZIPs keep theirs apart", async () => {
    const both = zipSync({
      "a/model.obj": strToU8(obj("model.mtl")), "a/model.mtl": strToU8(mtl(RED)),
      "b/model.obj": strToU8(obj("./tex/model.mtl")), "b/tex/model.mtl": strToU8(mtl(BLUE)),
      "z/model.mtl": strToU8(mtl(GREEN)),
    });
    expect((await colours([new File([both as BlobPart], "both.zip")])).map(([, colour]) => colour)).toEqual(["#ff0000", "#0000ff"]);
    const one = (kd: string) => zipSync({ "tinker.obj": strToU8(obj("obj.mtl")), "obj.mtl": strToU8(mtl(kd)) });
    expect((await colours([new File([one(RED) as BlobPart], "one.zip"), new File([one(BLUE) as BlobPart], "two.zip")])).map(([, colour]) => colour)).toEqual(["#ff0000", "#0000ff"]);
  });

  it("a .mtl no model names still gives its colours, the last one first as before", async () => {
    expect(await colours([
      new File([obj("gone.mtl")], "part.obj"), new File([mtl(RED)], "one.mtl"), new File([mtl(BLUE)], "two.mtl"),
    ])).toEqual([["part", "#0000ff"]]);
    // Its own .mtl knows only another material: the colour comes from the other file, as before.
    expect(await colours([
      new File([obj("part.mtl")], "part.obj"), new File([mtl(RED)], "one.mtl"), new File([mtl(BLUE, "Other")], "part.mtl"),
    ])).toEqual([["part", "#ff0000"]]);
  });
});
