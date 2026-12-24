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

  it("found by a way up a folder, behind many corners, and in the own folder or ZIP where none is named", async () => {
    const up = zipSync({
      "models/a/part.obj": strToU8(obj("../shared/mat.mtl")), "models/shared/mat.mtl": strToU8(mtl(RED)), "other/mat.mtl": strToU8(mtl(BLUE)),
    });
    expect(await colours([new File([up as BlobPart], "up.zip")])).toEqual([["part", "#ff0000"]]);
    const late = `${"v 1.000000 2.000000 3.000000\n".repeat(3000)}usemtl mtllib\n# mtllib two_mat.mtl\n${"vn 0 0 1\n".repeat(9000)}mtllib one_mat.mtl\n${obj(null).replace("f 1 3 2\nf 1 2 4\nf 2 3 4\nf 3 1 4", "f -4 -2 -3\nf -4 -3 -1\nf -3 -2 -1\nf -2 -4 -1")}`;
    expect((await colours([
      new File([late], "one.obj"), new File([mtl(RED)], "one_mat.mtl"), new File([obj("two_mat.mtl")], "two.obj"), new File([mtl(BLUE)], "two_mat.mtl"),
    ])).map(([, colour]) => colour)).toEqual(["#ff0000", "#0000ff"]);
    const folders = zipSync({
      "a/model.obj": strToU8(obj(null)), "a/obj.mtl": strToU8(mtl(RED)), "b/model.obj": strToU8(obj(null)), "b/obj.mtl": strToU8(mtl(BLUE)),
    });
    expect((await colours([new File([folders as BlobPart], "folders.zip")])).map(([, colour]) => colour)).toEqual(["#ff0000", "#0000ff"]);
    const beside = (kd: string) => zipSync({ "mesh/part.obj": strToU8(obj("mat.mtl")), "materials/mat.mtl": strToU8(mtl(kd)) });
    expect((await colours([new File([beside(RED) as BlobPart], "one.zip"), new File([beside(BLUE) as BlobPart], "two.zip")])).map(([, colour]) => colour)).toEqual(["#ff0000", "#0000ff"]);
    const above = zipSync({ "a/part.obj": strToU8(obj("../../mat.mtl")), "a/mat.mtl": strToU8(mtl(RED)), "mat.mtl": strToU8(mtl(BLUE)) });
    expect(await colours([new File([above as BlobPart], "above.zip")])).toEqual([["part", "#ff0000"]]);
    const one = (kd: string) => zipSync({ "model.obj": strToU8(obj(null)), "obj.mtl": strToU8(mtl(kd)) });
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
