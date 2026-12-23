import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";

/* A material file that cannot be read, such as a folder named colours.mtl: one file refused, not the end of the import. */

const unreadable = () => {
  const file = new File([""], "colours.mtl");
  Object.defineProperty(file, "text", { value: () => Promise.reject(new DOMException("A requested file or directory could not be found", "NotFoundError")) });
  return file;
};
const obj = () => new File(["v 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 10\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 3 1 4\n"], "part.obj");

describe("a material file that cannot be read (audit gp33-05)", () => {
  it("is named as refused, and the model beside it comes in", async () => {
    const result = (await importModelFiles([obj(), unreadable()]))!;
    expect(result.importedFileNames).toEqual(["part.obj"]);
    expect(result.shapes).toHaveLength(1);
    expect(result.failures).toEqual([{ fileName: "colours.mtl", reason: "The file could not be read" }]);
  });

  it("is named as refused on its own too, not as a file of colours only", async () => {
    const result = (await importModelFiles([unreadable()]))!;
    expect(result.mtlOnly).toBe(false);
    expect(result.failures.map((failure) => failure.fileName)).toEqual(["colours.mtl"]);
  });
});
