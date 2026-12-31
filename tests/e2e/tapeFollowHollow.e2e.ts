import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { followTapeEdges } from "@/components/workplane/viewportTape";
import type { WorkplaneShape } from "@/types/layerling";

// Layerling is Y-up; OCCT primitives are built along Z.
const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/*
 * Discussion #3234, on meshes as the kernel makes them: hollowed once at the old size and once at the new one, a
 * measurement inside reads what the measures of the body say. Triangles come in another number and order each time.
 */
describe("a measurement inside a body the kernel hollowed", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  /** The body hollowed, as the editor keeps it: centred across, standing on y = 0. */
  function hollowed(make: () => ShapeHandle, wall: number, openings: Parameters<typeof shellSolid>[3]): WorkplaneShape {
    const raw = make();
    const solid = kernel.transform(raw, ROTATE_Z_TO_Y);
    const result = shellSolid(kernel, solid, wall, openings);
    const { positions, indices } = kernel.tessellate(result, { linearDeflection: 0.05, angularDeflection: 0.2 });
    [raw, solid, result].forEach((handle) => kernel.release(handle));
    const box = new THREE.Box3();
    const points = Array.from(indices, (index) => new THREE.Vector3(positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]));
    points.forEach((point) => box.expandByPoint(point));
    const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
    const flat = points.flatMap((point) => [point.x - middle.x, point.y - box.min.y, point.z - middle.z]);
    return {
      id: "a", name: "Body", kind: "mesh", x: 0, z: 0, elevation: 0, rotation: 0, color: "#fff", width: size.x, height: size.y, depth: size.z, size: Math.max(size.x, size.z),
      importedMesh: { positions: flat, normals: [], baseWidth: size.x, baseHeight: size.y, baseDepth: size.z, triangleCount: flat.length / 9 },
      edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature: { kind: "shell", amount: wall, edgeCount: 0, openings }, before: {} }],
    } as unknown as WorkplaneShape;
  }

  /** The distance between two places on the body before, given in millimetres from its middle, read on the body after. */
  function read(before: WorkplaneShape, after: WorkplaneShape, from: number[], to: number[], kind: "vertex" | "edge") {
    const [was, is] = [before, after].map((shape) => [shape.width!, shape.height, shape.depth!]);
    const points = [from, to].map((place, index) => ({
      id: `p${index}`, x: 0, y: 0, z: 0, attachment: { shapeId: "a", kind, normalized: place.map((value, axis) => value / was[axis]) as [number, number, number] },
    }));
    const { places } = followTapeEdges({ points, segments: [] } as never, new Map([["a", before]]), new Map([["a", after]]));
    const ends = ["p0", "p1"].map((id) => new THREE.Vector3(...(places.get(id) ?? [NaN, NaN, NaN]).map((part, axis) => part * is[axis])));
    return ends[0].distanceTo(ends[1]);
  }

  it.each([["top"], ["none"], [["front"]], [["left", "right"]]] as const)("reads the floor of a box open at %s", (openings) => {
    const box = (width: number, depth: number, height: number, wall: number) => hollowed(() => kernel.makeBox(width, depth, height), wall, openings as Parameters<typeof shellSolid>[3]);
    const before = box(60, 40, 30, 2);
    const open = Array.isArray(openings) && (openings as readonly string[]).includes("left");
    // The two long edges of the floor inside, across the depth; at the front the floor of an open side runs to the outside.
    const [side, front] = [open ? 30 : 28, Array.isArray(openings) && (openings as readonly string[]).includes("front")];
    const z = front ? 20 : 18;
    const across = (after: WorkplaneShape) => read(before, after, [-side, -13, z], [side, -13, z], "vertex");
    expect(across(box(80, 40, 30, 2))).toBeCloseTo(open ? 80 : 76, 2);
    expect(across(box(60, 40, 30, 3))).toBeCloseTo(open ? 60 : 54, 2);
    expect(across(box(90, 70, 50, 2.5))).toBeCloseTo(open ? 90 : 85, 2);
  });

  it("reads across the inside of a hollowed cylinder", () => {
    const tube = (radius: number, height: number, wall: number) => hollowed(() => kernel.makeCylinder(radius, height), wall, "top");
    const before = tube(20, 30, 2);
    // On the true circle, where the tape measure puts the points; the corners of the drawn rim lie on it.
    const across = (after: WorkplaneShape) => read(before, after, [-18, 15, 0], [18, 15, 0], "edge");
    expect(Math.abs(across(tube(30, 30, 2)) - 56)).toBeLessThan(0.01);
    expect(Math.abs(across(tube(20, 40, 3)) - 34)).toBeLessThan(0.01);
  });
});
