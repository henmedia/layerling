import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { chamfilletSolid } from "@/lib/cadChamfillet";
import { orientedFaceNormal } from "@/lib/cadShell";

// Layerling is Y-up; OCCT primitives are built along Z.
const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

describe("chamfilleting a solid with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function yUp(shape: ShapeHandle) {
    const turned = kernel.transform(shape, ROTATE_Z_TO_Y);
    kernel.release(shape);
    return turned;
  }

  // 40 x 20 x 30 (x, y = up, z), standing on y = 0.
  function box() {
    return yUp(kernel.makeBox(40, 30, 20));
  }

  function bottomEdgesOf(solid: ShapeHandle): { bottom: ShapeHandle[]; all: ShapeHandle[] } {
    const bounds = kernel.getBoundingBox(solid, false);
    const all = kernel.getSubShapes(solid, "edge");
    const bottom = all.filter((edge) => {
      const boxBounds = kernel.getBoundingBox(edge, false);
      return Math.abs(boxBounds.ymin - bounds.ymin) < 1e-3 && Math.abs(boxBounds.ymax - bounds.ymin) < 1e-3;
    });
    return { bottom, all };
  }

  it("chamfillets all four bottom edges of a box into a valid solid with a flat bed chamfer and curved upper blend", () => {
    const solid = box();
    const { bottom, all } = bottomEdgesOf(solid);
    expect(bottom).toHaveLength(4);

    const baseChamferOnly = kernel.chamfer(solid, bottom, 1);
    const result = chamfilletSolid(kernel, solid, bottom, 2, 45);

    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    const fullVolume = 40 * 20 * 30;
    const baseChamferVolume = kernel.getVolume(baseChamferOnly);
    const chamfilletVolume = kernel.getVolume(result);
    // Rounding the upper transition removes more material than the 0.5x base chamfer starter alone.
    expect(chamfilletVolume).toBeLessThan(baseChamferVolume);
    expect(chamfilletVolume).toBeGreaterThan(fullVolume - 2000);

    // The result must contain 4 clean cylindrical upper wall blends and zero pinched bspline corner patches.
    const faces = kernel.getSubShapes(result, "face");
    const surfaceTypes = faces.map((face) => kernel.surfaceType(face));
    expect(surfaceTypes.filter((type) => type === "cylinder")).toHaveLength(4);
    expect(surfaceTypes.filter((type) => type === "bspline")).toHaveLength(0);
    faces.forEach((face) => kernel.release(face));

    all.forEach((edge) => kernel.release(edge));
    kernel.release(baseChamferOnly);
    kernel.release(result);
    kernel.release(solid);
  });

  it("chamfillets a single bottom edge of a box without trying to fillet its side end-caps", () => {
    const solid = box();
    const { bottom, all } = bottomEdgesOf(solid);
    const result = chamfilletSolid(kernel, solid, [bottom[0]], 2, 45);

    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    const faces = kernel.getSubShapes(result, "face");
    const surfaceTypes = faces.map((face) => kernel.surfaceType(face));
    expect(surfaceTypes).toContain("cylinder");
    faces.forEach((face) => kernel.release(face));

    all.forEach((edge) => kernel.release(edge));
    kernel.release(result);
    kernel.release(solid);
  });

  it("chamfillets the bottom circular edge of a cylinder", () => {
    const cylinder = yUp(kernel.makeCylinder(12, 20));
    const { bottom, all } = bottomEdgesOf(cylinder);
    expect(bottom).toHaveLength(1);

    const result = chamfilletSolid(kernel, cylinder, bottom, 2, 45);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    // A chamfilleted cylinder bottom has a conical base chamfer and a rounded upper transition (a torus or a spline).
    const faces = kernel.getSubShapes(result, "face");
    const surfaceTypes = faces.map((face) => kernel.surfaceType(face));
    expect(surfaceTypes).toContain("cone");
    expect(surfaceTypes.some((type) => type === "torus" || type === "bspline")).toBe(true);
    faces.forEach((face) => kernel.release(face));

    all.forEach((edge) => kernel.release(edge));
    kernel.release(result);
    kernel.release(cylinder);
  });

  it("supports custom base chamfer angles", () => {
    const solid = box();
    const { bottom, all } = bottomEdgesOf(solid);
    const result = chamfilletSolid(kernel, solid, bottom, 2, 35);

    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    all.forEach((edge) => kernel.release(edge));
    kernel.release(result);
    kernel.release(solid);
  });

  it("chamfillets the foot of a cylinder at the bottom and leaves its top rim alone (#570)", () => {
    const solid = yUp(kernel.makeCylinder(15, 30));
    const { bottom, all } = bottomEdgesOf(solid);
    expect(bottom).toHaveLength(1);
    const result = chamfilletSolid(kernel, solid, bottom, 4, 45);

    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    // The chamfer sits on the plate and the blend above it; nothing is rounded at the top, where the wall still meets
    // the lid at its full radius. The wall used to be taken for a new face, so the lid's rim was rounded as well.
    const faces = kernel.getSubShapes(result, "face");
    const parts = faces.map((face) => ({ type: kernel.surfaceType(face), box: kernel.getBoundingBox(face, false) }));
    const lid = parts.find((part) => part.type === "plane" && part.box.ymin > 29.99);
    expect(lid).toBeDefined();
    expect((lid!.box.xmax - lid!.box.xmin) / 2).toBeCloseTo(15, 3);
    const chamfer = parts.find((part) => part.type === "cone");
    expect(chamfer).toBeDefined();
    expect(chamfer!.box.ymax).toBeLessThan(2);
    expect(parts.filter((part) => part.box.ymin > 25 && part.type !== "plane")).toHaveLength(0);
    faces.forEach((face) => kernel.release(face));

    all.forEach((edge) => kernel.release(edge));
    kernel.release(result);
    kernel.release(solid);
  });
  it("chamfillets the foot of a cone with a pointed tip: chamfer on the plate, blend into the wall (forum, DrJones)", () => {
    // The tip is an edge of no length; the wall used to be taken for a new face because of it, so the edge between the
    // plate and the chamfer was rounded instead of the one between the chamfer and the wall.
    const cone = yUp(kernel.makeCone(10, 0, 20));
    const { bottom, all } = bottomEdgesOf(cone);
    expect(bottom).toHaveLength(1);
    const result = chamfilletSolid(kernel, cone, bottom, 2, 45);

    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.isSolid(result)).toBe(true);

    const faces = kernel.getSubShapes(result, "face");
    const parts = faces.map((face) => ({ type: kernel.surfaceType(face), box: kernel.getBoundingBox(face, false) }));
    // The blend runs on into the wall: it ends well above the small chamfer on the plate, at the wall's own radius.
    const blend = parts.find((part) => part.type === "torus" || part.type === "bspline");
    expect(blend).toBeDefined();
    expect(blend!.box.ymax).toBeGreaterThan(1.2);
    expect((blend!.box.xmax - blend!.box.xmin) / 2).toBeGreaterThan(9.2);
    const chamfer = parts.find((part) => part.type === "cone" && part.box.ymax < 0.5);
    expect(chamfer).toBeDefined();
    faces.forEach((face) => kernel.release(face));

    all.forEach((edge) => kernel.release(edge));
    kernel.release(result);
    kernel.release(cone);
  });

  type Box = ReturnType<OcctKernel["getBoundingBox"]>;
  const edgesWhere = (solid: ShapeHandle, test: (b: Box) => boolean) =>
    kernel.getSubShapes(solid, "edge").filter((edge) => test(kernel.getBoundingBox(edge, false)));
  const partsOf = (solid: ShapeHandle) =>
    kernel.getSubShapes(solid, "face").map((face) => ({ face, type: kernel.surfaceType(face), box: kernel.getBoundingBox(face, false) }));
  /** Planes level with no axis: the bevels. */
  const isBevel = (part: { type: string; box: Box }) =>
    part.type === "plane" && part.box.xmax - part.box.xmin > 1e-4 && part.box.ymax - part.box.ymin > 1e-4 && part.box.zmax - part.box.zmin > 1e-4;
  const unwrap = (shape: ShapeHandle) => kernel.getSubShapes(shape, "solid")[0];
  const prism = (corners: Array<[number, number]>) => kernel.extrude(kernel.makeFace(kernel.makeWire(corners.map(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % corners.length];
    return kernel.makeLineEdge({ x, y: 0, z }, { x: nx, y: 0, z: nz });
  }))), 0, 20, 0);

  it("rounds the upper rail of a single edge's chamfer at every angle, not the end of the body", () => {
    for (const angle of [15, 30, 45, 60, 75]) {
      for (const atX of [false, true]) {
        const solid = kernel.makeBox(40, 20, 40);
        const picked = edgesWhere(solid, (b) => b.ymax < 1e-6 && (atX ? b.xmax : b.zmax) < 1e-6);
        expect(picked).toHaveLength(1);
        const parts = partsOf(chamfilletSolid(kernel, solid, picked, 4, angle));
        const blends = parts.filter((part) => part.type === "cylinder");
        const bevels = parts.filter(isBevel);
        expect(blends, `${angle} degrees`).toHaveLength(1);
        expect(bevels).toHaveLength(1);
        const deep = (b: Box) => (atX ? b.xmax - b.xmin : b.zmax - b.zmin);
        const along = (b: Box) => (atX ? b.zmax - b.zmin : b.xmax - b.xmin);
        // Both run the body's whole length, and together they reach in by the chamfer's setback.
        expect(along(blends[0].box)).toBeCloseTo(40, 4);
        expect(along(bevels[0].box)).toBeCloseTo(40, 4);
        expect(deep(blends[0].box) + deep(bevels[0].box)).toBeCloseTo(2, 4);
        expect(blends[0].box.ymin).toBeCloseTo(bevels[0].box.ymax, 4);
      }
    }
  });

  it("takes the rails on the picked edge's own faces where another picked edge lies nearer (Antigravity round 1)", () => {
    // A step cut into the front: its short upright-to-the-view edge has its middle nearer to the steep bevel than the
    // bottom edge has.
    const stepped = unwrap(kernel.cut(kernel.makeBox(10, 10, 10), kernel.translate(kernel.makeBox(6, 8, 2), 5, 3, 1.8)));
    const bottom = edgesWhere(stepped, (b) => b.ymax < 1e-6 && b.zmax < 1e-6);
    const step = edgesWhere(stepped, (b) => Math.abs(b.xmin - 5) + Math.abs(b.xmax - 5) < 1e-6 && Math.abs(b.ymax - 3) < 1e-6);
    expect(bottom).toHaveLength(1);
    expect(step).toHaveLength(1);
    const result = chamfilletSolid(kernel, stepped, [...bottom, ...step], 3, 75);
    expect(kernel.isValid(result)).toBe(true);
    const low = partsOf(result).filter((part) => part.type === "cylinder" && part.box.zmin < 1e-4);
    expect(low).toHaveLength(1);
    expect(low[0].box.xmax - low[0].box.xmin).toBeCloseTo(10, 4);
    expect(low[0].box.ymin).toBeGreaterThan(1);
  });

  it("rounds the rail, not the end, where the chamfer runs on round a corner to another picked edge's back wall (Antigravity round 2)", () => {
    // The front left corner is rounded, so the chamfer runs on along the left side, whose end lies on the back wall. A
    // notch keeps the second picked edge, at the bottom of that same back wall, apart from it.
    const plain = kernel.makeBox(30, 10, 20);
    const corner = edgesWhere(plain, (b) => b.ymax - b.ymin > 9.9 && b.xmax < 1e-6 && b.zmax < 1e-6);
    expect(corner).toHaveLength(1);
    const rounded = unwrap(kernel.fillet(plain, corner, 3));
    // At 75 degrees the chamfer is 3.7 mm high, more than the wall under the low notch.
    for (const [notch, depth, angles] of [[10, 5, [60, 75]], [3, 2, [60]]] as Array<[number, number, number[]]>) {
      const solid = unwrap(kernel.cut(rounded, kernel.translate(kernel.makeBox(10, notch, depth), 10, 0, 20 - depth)));
      const front = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.zmax < 1e-6 && b.xmax - b.xmin > 20);
      const back = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.zmin > 19.99 && b.xmin > 19.99 && b.xmax > 29.99);
      expect(front).toHaveLength(1);
      expect(back).toHaveLength(1);
      for (const angle of angles) {
        const result = chamfilletSolid(kernel, solid, [...front, ...back], 2, angle);
        expect(kernel.isValid(result)).toBe(true);
        // The left side's blend runs its whole length, from the rounded corner to the back wall.
        const left = partsOf(result).filter((part) => part.type === "cylinder" && part.box.xmin < 1e-3 && part.box.zmax > 19.99);
        expect(left, `${notch} ${angle}`).toHaveLength(1);
        expect(left[0].box.zmin).toBeCloseTo(3, 3);
        expect(left[0].box.xmax).toBeLessThan(1);
      }
    }
  });

  it("rounds the rail, not a slanted end, where the chamfer runs on round a corner (Antigravity round 3)", () => {
    // Like above, but the left side meets the back wall at 135 degrees, so its end comes well opposed to a rail.
    const plain = kernel.extrude(kernel.makeFace(kernel.makeWire(([[0, 0], [45, 0], [45, 20], [20, 20]] as Array<[number, number]>).map(([x, z], i, all) => {
      const [nx, nz] = all[(i + 1) % all.length];
      return kernel.makeLineEdge({ x, y: 0, z }, { x: nx, y: 0, z: nz });
    }))), 0, 12, 0);
    const corner = edgesWhere(plain, (b) => b.ymax - b.ymin > 11.9 && b.xmax < 1e-6 && b.zmax < 1e-6);
    expect(corner).toHaveLength(1);
    const rounded = unwrap(kernel.fillet(plain, corner, 3));
    const solid = unwrap(kernel.cut(rounded, kernel.translate(kernel.makeBox(8, 12, 5), 25, 0, 15)));
    const front = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.zmax < 1e-6 && b.xmax - b.xmin > 20);
    const back = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.zmin > 19.99 && b.xmin > 32.9);
    expect(front).toHaveLength(1);
    expect(back).toHaveLength(1);
    for (const angle of [15, 30, 45]) {
      const result = chamfilletSolid(kernel, solid, [...front, ...back], 2, angle);
      expect(kernel.isValid(result)).toBe(true);
      // Nothing is rounded along the back wall between the slanted side and the notch.
      const end = partsOf(result).filter((part) => part.type === "cylinder" && part.box.zmin > 15 && part.box.xmax < 30);
      expect(end, `${angle} degrees`).toHaveLength(0);
    }
  });

  it("rounds the rail of a chamfer that runs on round a half circle, not the wall it ends at (Antigravity round 4)", () => {
    const point = (x: number, z: number) => ({ x, y: 0, z });
    const solidFrom = (edges: ShapeHandle[]) => kernel.extrude(kernel.makeFace(kernel.makeWire(edges)), 0, 12, 0);
    // A front edge, a half circle of radius 12 and the wall at x = 20 that it ends at, notched in its middle.
    const body = solidFrom([
      kernel.makeLineEdge(point(0, 0), point(20, 0)),
      kernel.makeArcEdge(point(20, 0), point(32, 12), point(20, 24)),
      kernel.makeLineEdge(point(20, 24), point(20, 40)),
      kernel.makeLineEdge(point(20, 40), point(0, 40)),
      kernel.makeLineEdge(point(0, 40), point(0, 0)),
    ]);
    const solid = unwrap(kernel.cut(body, kernel.translate(kernel.makeBox(5, 12, 6), 15, 0, 28)));
    const front = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.zmax < 1e-6);
    const wall = edgesWhere(solid, (b) => b.ymax < 1e-6 && b.xmin > 19.99 && b.zmin > 33.99);
    expect(front).toHaveLength(1);
    expect(wall).toHaveLength(1);
    for (const angle of [15, 30, 45, 60, 75]) {
      const together = chamfilletSolid(kernel, solid, [...front, ...wall], 2, angle);
      expect(kernel.isValid(together), `${angle} degrees`).toBe(true);
      // The two runs lie apart, so together they take away what each takes away alone.
      const full = kernel.getVolume(solid);
      const taken = [front, wall].map((run) => full - kernel.getVolume(chamfilletSolid(kernel, solid, run, 2, angle)));
      expect(full - kernel.getVolume(together), `${angle} degrees`).toBeCloseTo(taken[0] + taken[1], 2);
    }
  });

  it("rounds four upright edges all along, at every angle", () => {
    for (const angle of [15, 30, 45, 60]) {
      const solid = kernel.makeBox(40, 20, 40);
      const result = chamfilletSolid(kernel, solid, edgesWhere(solid, (b) => b.ymax - b.ymin > 19.9), 4, angle);
      const parts = partsOf(result);
      const blends = parts.filter((part) => part.type === "cylinder");
      expect(kernel.isValid(result)).toBe(true);
      expect(blends, `${angle} degrees`).toHaveLength(4);
      for (const part of [...blends, ...parts.filter(isBevel)]) expect(part.box.ymax - part.box.ymin).toBeCloseTo(20, 4);
      expect(parts.filter((part) => part.type !== "plane")).toHaveLength(4);
    }
  });

  it("runs smoothly from the chamfer into the round and from the round into the wall (PR #531)", () => {
    const inner = (b: Box) => b.xmin > 9.9 && b.xmax < 30.1 && b.zmin > 9.9 && b.zmax < 30.1;
    const hole = (depth: number) => unwrap(kernel.cut(kernel.makeBox(40, 20, 40), kernel.translate(kernel.makeBox(20, 40, 20), 10, depth, 10)));
    const cases: Array<[string, () => ShapeHandle, (b: Box) => boolean, number]> = [
      ["box", () => kernel.makeBox(40, 20, 40), (b) => b.ymax < 1e-6, 4],
      ["L", () => prism([[0, 0], [40, 0], [40, 15], [15, 15], [15, 40], [0, 40]]), (b) => b.ymax < 1e-6, 6],
      ["through hole", () => hole(-10), (b) => b.ymax < 1e-6 && inner(b), 4],
      ["pocket floor", () => hole(10), (b) => b.ymin > 9.9 && b.ymax < 10.1 && inner(b), 4],
    ];
    for (const [name, make, test, count] of cases) {
      for (const angle of [15, 30, 45, 60, 75]) {
        const solid = make();
        const picked = edgesWhere(solid, test);
        expect(picked, name).toHaveLength(count);
        const result = chamfilletSolid(kernel, solid, picked, 4, angle);
        expect(kernel.isValid(result)).toBe(true);
        const parts = partsOf(result);
        const blends = parts.filter((part) => part.type === "cylinder");
        expect(blends, `${name} ${angle}`).toHaveLength(count);
        for (const blend of blends) {
          // Its two long sides: one on the bevel, one on the wall, and no crease at either.
          const own = new Set(kernel.getSubShapes(blend.face, "edge").map((edge) => kernel.hashCode(edge, 2_147_483_647)));
          let seams = 0;
          for (const other of parts) {
            if (other.type !== "plane") continue;
            for (const edge of kernel.getSubShapes(other.face, "edge")) {
              if (!own.has(kernel.hashCode(edge, 2_147_483_647))) continue;
              const { first, last } = kernel.curveParameters(edge);
              const at = kernel.curvePointAtParam(edge, (first + last) / 2);
              const a = orientedFaceNormal(kernel, blend.face, at);
              const b = orientedFaceNormal(kernel, other.face, at);
              expect(a.x * b.x + a.y * b.y + a.z * b.z, `${name} ${angle}`).toBeGreaterThan(0.99999);
              seams += 1;
            }
          }
          expect(seams, `${name} ${angle}`).toBe(2);
        }
      }
    }
  });
});
