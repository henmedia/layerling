import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { importedMeshesExportFile, importedMeshesStlFile, joinedMeshExportFile, meshExportFile } from "@/lib/meshExportFile";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The STL of imported meshes that stand apart is written straight off their numbers (importedMeshesStlFile), without
 * the long way's array for every corner and every triangle. It has to be the very file the long way writes: these
 * tests hold the two together, and hold the short way off everything it does not know.
 */

/** A bumpy closed-looking soup of plain, uneven numbers. */
function soup(triangles: number, seed = 1) {
  const positions: number[] = [];
  for (let index = 0; index < triangles; index += 1) {
    const x = ((index * seed) % 97) * 0.37 + Math.fround(index * 0.013);
    const y = (index % 31) * 0.53;
    const z = ((index + seed) % 53) * 0.41;
    positions.push(x, y, z, x + 1.25, y + 0.1 * (index % 3), z, x, y + 0.75, z + 1.5);
  }
  return positions;
}

function mesh(overrides: Partial<WorkplaneShape> = {}, triangles = 300, seed = 1): WorkplaneShape {
  return canonicalizeShape({ ...importedShapeFromTriangleSoup("part.stl", soup(triangles, seed), undefined), id: `mesh-${seed}`, ...overrides });
}

async function bothWays(shapes: WorkplaneShape[]) {
  const short = importedMeshesStlFile(shapes);
  const long = await joinedMeshExportFile(shapes, "stl", "test");
  return { short, long };
}

function expectSameFile(short: Awaited<ReturnType<typeof bothWays>>["short"], long: Awaited<ReturnType<typeof bothWays>>["long"]) {
  expect(short).not.toBeNull();
  expect(short!.bytes.byteLength).toBe(long.bytes.byteLength);
  expect(Buffer.from(short!.bytes).equals(Buffer.from(long.bytes))).toBe(true);
  expect({ ...short!, bytes: null }).toEqual({ ...long, bytes: null });
}

describe("the short way to an STL of imported meshes", () => {
  it("writes the long way's file for a mesh as it was imported", async () => {
    const { short, long } = await bothWays([mesh()]);
    expectSameFile(short, long);
    expect(short!.triangles).toBe(300);
  });

  it("writes it for a mesh that was moved, lifted, turned and stretched", async () => {
    const base = mesh();
    const placed = { ...base, x: -37.25, z: 12.5, elevation: 4.75, rotation: 33, rotationX: 12.5, rotationZ: -71, width: base.width * 1.7, depth: base.depth * 0.6, height: base.height * 2.3 };
    const { short, long } = await bothWays([canonicalizeShape(placed)]);
    expectSameFile(short, long);
  });

  it("turns the triangles of a mesh mirrored on one axis or on all three, and leaves them on two", async () => {
    for (const mirror of [{ mirrorX: true }, { mirrorZ: true }, { mirrorX: true, mirrorY: true }, { mirrorX: true, mirrorY: true, mirrorZ: true }]) {
      const { short, long } = await bothWays([mesh({ ...mirror, rotation: 20 } as Partial<WorkplaneShape>)]);
      expectSameFile(short, long);
    }
  });

  it("writes several meshes that stand apart in their order, and leaves a ruler out", async () => {
    const ruler = { ...mesh({}, 4, 5), id: "ruler", kind: "ruler" } as WorkplaneShape;
    const { short, long } = await bothWays([mesh({ x: -200 }), ruler, mesh({ x: 200, elevation: 3 }, 120, 7)]);
    expectSameFile(short, long);
    expect(short!.bodies).toBe(2);
  });

  it("is the way meshExportFile takes for them", async () => {
    const shapes = [mesh({ x: 5, rotation: 45 })];
    const file = await meshExportFile(shapes, "stl", "test");
    expect(Buffer.from(file.bytes).equals(Buffer.from(importedMeshesStlFile(shapes)!.bytes))).toBe(true);
  });

  it("leaves everything else to the long way", () => {
    const box = canonicalizeShape({ ...mesh(), id: "box", kind: "box", importedMesh: undefined });
    expect(importedMeshesStlFile([])).toBeNull();
    expect(importedMeshesStlFile([box])).toBeNull();
    expect(importedMeshesStlFile([mesh(), box])).toBeNull();
    // A hole, even one that reaches nothing.
    expect(importedMeshesStlFile([mesh(), mesh({ x: 500, hole: true }, 50, 3)])).toBeNull();
    // Two meshes that touch are joined by the long way.
    expect(importedMeshesStlFile([mesh(), mesh({}, 300, 2)])).toBeNull();
    // A twist moves the corners first.
    expect(importedMeshesStlFile([mesh({ extrudeTwist: 30 })])).toBeNull();
    // A mesh whose numbers do not make whole triangles.
    const odd = mesh();
    expect(importedMeshesStlFile([{ ...odd, importedMesh: { ...odd.importedMesh!, positions: odd.importedMesh!.positions.slice(0, -3) } }])).toBeNull();
  });
});

/** A 3MF's parts by name: the packed file carries the time it was packed, its parts do not. */
function parts(bytes: Uint8Array) {
  return Object.fromEntries(Object.entries(unzipSync(bytes)).map(([name, part]) => [name, Buffer.from(part).toString("latin1")]));
}

async function bothColourWays(shapes: WorkplaneShape[], format: "3mf" | "obj", thumbnail?: Uint8Array) {
  const short = await importedMeshesExportFile(shapes, format, "A <test> & more", thumbnail);
  const long = await joinedMeshExportFile(shapes, format, "A <test> & more", thumbnail);
  expect(short).not.toBeNull();
  expect({ ...short!, bytes: null }).toEqual({ ...long, bytes: null });
  if (format === "obj") expect(Buffer.from(short!.bytes).equals(Buffer.from(long.bytes))).toBe(true);
  else expect(parts(short!.bytes)).toEqual(parts(long.bytes));
  return short!;
}

describe("the short way to a 3MF or an OBJ of imported meshes", () => {
  for (const format of ["3mf", "obj"] as const) {
    it(`writes the long way's ${format} for a mesh as it was imported, moved, turned, stretched and mirrored`, async () => {
      const base = mesh({ name: "Größe 5 <a&b>", color: "#3fa7d6" });
      await bothColourWays([base], format);
      await bothColourWays([canonicalizeShape({ ...base, x: -37.25, z: 12.5, elevation: 4.75, rotation: 33, rotationX: 12.5, rotationZ: -71, width: base.width * 1.7, depth: base.depth * 0.6, height: base.height * 2.3 })], format);
      for (const mirror of [{ mirrorX: true }, { mirrorX: true, mirrorY: true }, { mirrorX: true, mirrorY: true, mirrorZ: true }]) {
        await bothColourWays([mesh({ ...mirror, rotation: 20, name: "" } as Partial<WorkplaneShape>)], format);
      }
    });

    it(`writes several bodies of several colours to the ${format} in the long way's order, colour by colour`, async () => {
      const ruler = { ...mesh({}, 4, 5), id: "ruler", kind: "ruler" } as WorkplaneShape;
      const shapes = [
        mesh({ x: -300, color: "#ff0000", name: "one" }),
        ruler,
        mesh({ x: 0, color: "#00ff00", name: "two" }, 120, 7),
        mesh({ x: 300, color: "#FF0000", name: "three" }, 90, 11),
        mesh({ x: 600, color: "not a colour", name: "four" }, 60, 13),
      ];
      const file = await bothColourWays(shapes, format, format === "3mf" ? new Uint8Array([137, 80, 78, 71, 1, 2, 3]) : undefined);
      expect(file.bodies).toBe(4);
      // One colour for all of them: nothing is put in another order.
      await bothColourWays(shapes.map((shape) => ({ ...shape, color: "#123456" })), format);
    });

    it(`welds the corners of the ${format} as the long way does: triangles without a face drop out`, async () => {
      const base = mesh({}, 40, 3);
      const positions = base.importedMesh!.positions.slice();
      // A triangle with two corners in one place, and one whose corners lie within the weld's reach of another's.
      positions[9 + 3] = positions[9]; positions[9 + 4] = positions[9 + 1]; positions[9 + 5] = positions[9 + 2];
      positions[18] = positions[0] + 0.000004;
      const file = await bothColourWays([{ ...base, importedMesh: { ...base.importedMesh!, positions } }], format);
      expect(file.triangles).toBe(40);
    });

    it(`is the way meshExportFile takes for a ${format}, and leaves everything else to the long way`, async () => {
      const shapes = [mesh({ x: 5, rotation: 45, color: "#abcdef" })];
      const file = await meshExportFile(shapes, format, "test");
      const short = await importedMeshesExportFile(shapes, format, "test");
      if (format === "obj") expect(Buffer.from(file.bytes).equals(Buffer.from(short!.bytes))).toBe(true);
      else expect(parts(file.bytes)).toEqual(parts(short!.bytes));
      const box = canonicalizeShape({ ...mesh(), id: "box", kind: "box", importedMesh: undefined });
      expect(await importedMeshesExportFile([], format, "test")).toBeNull();
      expect(await importedMeshesExportFile([mesh(), box], format, "test")).toBeNull();
      expect(await importedMeshesExportFile([mesh(), mesh({ x: 500, hole: true }, 50, 3)], format, "test")).toBeNull();
      expect(await importedMeshesExportFile([mesh(), mesh({}, 300, 2)], format, "test")).toBeNull();
      expect(await importedMeshesExportFile([mesh({ extrudeTwist: 30 })], format, "test")).toBeNull();
      // A painted body and a group have colours per face, which the long way knows.
      expect(await importedMeshesExportFile([mesh({ paint: [{ color: "#ff0000" }] } as unknown as Partial<WorkplaneShape>)], format, "test")).toBeNull();
      expect(await importedMeshesExportFile([mesh({ groupedShapes: [mesh({}, 20, 9)] })], format, "test")).toBeNull();
    });
  }

  it("is importedMeshesStlFile for an STL", async () => {
    const shapes = [mesh({ x: 5 })];
    expect(Buffer.from((await importedMeshesExportFile(shapes, "stl", "test"))!.bytes).equals(Buffer.from(importedMeshesStlFile(shapes)!.bytes))).toBe(true);
  });
});

describe("\"Keep overlapping bodies as they are\" (#2489)", () => {
  const box = (overrides: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
    id: "box", name: "box", kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...overrides,
  } as WorkplaneShape);
  const overlapping = () => [box({ id: "a", name: "a" }), box({ id: "b", name: "b", x: 10, color: "#00ff00" })];

  // What the export does without it (joins one colour, cuts for another) needs the Manifold kernel, which a unit
  // test cannot load; these hold what the option itself promises.
  it("writes each of two overlapping boxes whole and in the order of the design, whatever their colours", async () => {
    const corners = (bytes: Uint8Array, name: string) => Buffer.from(bytes).toString("utf8").split(/\no /).find((part) => part.startsWith(name))!.split("\n").filter((line) => line.startsWith("v ")).length;
    for (const shapes of [overlapping(), overlapping().map((shape) => ({ ...shape, color: "#ff0000" }))]) {
      for (const format of ["stl", "3mf", "obj"] as const) {
        const kept = await meshExportFile(shapes, format, "test", undefined, { keepOverlaps: true });
        expect({ bodies: kept.bodies, triangles: kept.triangles, merged: kept.merged, failed: kept.failed, splinters: kept.splinters }).toEqual({ bodies: 2, triangles: 24, merged: 0, failed: 0, splinters: 0 });
      }
      const obj = await meshExportFile(shapes, "obj", "test", undefined, { keepOverlaps: true });
      const alone = await meshExportFile([shapes[0]], "obj", "test", undefined, { keepOverlaps: true });
      expect(corners(alone.bytes, "a")).toBe(8);
      expect(corners(obj.bytes, "a")).toBe(8);
      expect(corners(obj.bytes, "b")).toBe(8);
      const text = Buffer.from(obj.bytes).toString("utf8");
      expect(text.indexOf("o a")).toBeLessThan(text.indexOf("o b"));
      // The first body is the very one it is on its own.
      expect(text.startsWith(Buffer.from(alone.bytes).toString("utf8").trimEnd())).toBe(true);
    }
  });

  it("takes the short way for imported meshes that touch, with the long way's file, in the design's order", async () => {
    const shapes = [mesh({ color: "#ff0000", name: "one" }), mesh({ color: "#00ff00", name: "two" }, 300, 2), mesh({ x: 3, color: "#ff0000", name: "three" }, 80, 5)];
    for (const format of ["stl", "3mf", "obj"] as const) {
      expect(await importedMeshesExportFile(shapes, format, "test")).toBeNull();
      const short = await importedMeshesExportFile(shapes, format, "test", undefined, { keepOverlaps: true });
      const long = await joinedMeshExportFile(shapes, format, "test", undefined, { keepOverlaps: true });
      expect(short).not.toBeNull();
      expect({ ...short!, bytes: null }).toEqual({ ...long, bytes: null });
      if (format === "3mf") expect(parts(short!.bytes)).toEqual(parts(long.bytes));
      else expect(Buffer.from(short!.bytes).equals(Buffer.from(long.bytes))).toBe(true);
      expect(short!.bodies).toBe(3);
    }
  });
});
