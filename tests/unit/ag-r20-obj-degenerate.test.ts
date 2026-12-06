import { describe, expect, it } from "vitest";
import { importedShapeFromObj } from "@/lib/objImport";

// One flat or doubled face in an OBJ broke the whole import, while a flat triangle went through (Antigravity round 20).

const cube = [
  "v 0 0 0", "v 1 0 0", "v 1 1 0", "v 0 1 0", "v 0 0 1", "v 1 0 1", "v 1 1 1", "v 0 1 1",
  "f 1 4 3 2", "f 5 6 7 8", "f 1 2 6 5", "f 2 3 7 6", "f 3 4 8 7", "f 4 1 5 8",
];

describe("OBJ import with a degenerate face", () => {
  it("drops a vertex named twice in a row and keeps the face", () => {
    const shape = importedShapeFromObj("doubled.obj", [...cube, "v 2 0 0", "v 3 0 0", "v 3 1 0", "f 9 10 10 11"].join("\n"));
    expect(shape.importedMesh?.triangleCount).toBe(13);
  });

  it("skips a quad whose corners lie on one line and imports the rest", () => {
    const shape = importedShapeFromObj("flat.obj", [...cube, "v 2 0 0", "v 3 0 0", "v 4 0 0", "v 5 0 0", "f 9 10 11 12"].join("\n"));
    expect(shape.importedMesh?.triangleCount).toBe(12);
  });

  it("skips a face that names one vertex only after the doubles go", () => {
    const shape = importedShapeFromObj("collapsed.obj", [...cube, "f 1 1 1 1"].join("\n"));
    expect(shape.importedMesh?.triangleCount).toBe(12);
  });

  it("still says so when nothing readable is left", () => {
    expect(() => importedShapeFromObj("none.obj", ["v 0 0 0", "v 1 0 0", "v 2 0 0", "v 3 0 0", "f 1 2 3 4"].join("\n"))).toThrow("OBJ has no readable mesh geometry");
  });
});
