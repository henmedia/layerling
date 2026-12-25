import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JoinType, OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";

// Layerling is Y-up; OCCT primitives are built along Z.
const ROTATE_Z_TO_Y: number[] = [
  1, 0, 0, 0,
  0, 0, 1, 0,
  0, -1, 0, 0,
];

describe("hollowing a solid with the real OCCT kernel", () => {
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

  function expectHollow(result: ShapeHandle, expectedVolume: number) {
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result)).toBeCloseTo(expectedVolume, 3);
    const bounds = kernel.getBoundingBox(result, false);
    // Walls grow inward: the outside does not move.
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(40, 4);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(20, 4);
    expect(bounds.zmax - bounds.zmin).toBeCloseTo(30, 4);
  }

  // Fratercula's 1 mm frame: a wall as thick as the part is tall. The height
  // only limits the wall where a floor or lid is left standing.
  it("hollows a 1 mm plate into a frame with a 1 mm wall", () => {
    const plate = yUp(kernel.makeBox(40, 30, 1));
    const result = shellSolid(kernel, plate, 1, "top-bottom");
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result)).toBeCloseTo(40 * 30 * 1 - 38 * 28 * 1, 3);
    kernel.release(result);
    kernel.release(plate);
  });

  it("leaves a floor thicker than half the height when only the top is open", () => {
    const plate = yUp(kernel.makeBox(40, 30, 2));
    const result = shellSolid(kernel, plate, 1.5, "top");
    expect(kernel.isValid(result)).toBe(true);
    // Cavity 37 x 27 x 0.5 above a 1.5 mm floor.
    expect(kernel.getVolume(result)).toBeCloseTo(40 * 30 * 2 - 37 * 27 * 0.5, 3);
    kernel.release(result);
    kernel.release(plate);
  });

  it("opens the top of a box like a tray", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, "top");
    // Cavity 36 x 18 x 26: the floor stays 2 mm, the top is gone.
    expectHollow(result, 40 * 20 * 30 - 36 * 18 * 26);
    kernel.release(result);
    kernel.release(solid);
  });

  // RobbieKnobbie's drawer slot (#159): one side open instead of the top.
  it("opens the front of a box like a drawer slot", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, ["front"]);
    // Cavity 36 x 16 x 28: walls left, right, top, bottom and back stay.
    expectHollow(result, 40 * 20 * 30 - 36 * 16 * 28);
    kernel.release(result);
    kernel.release(solid);
  });

  it("opens two opposite sides into a tunnel", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, ["left", "right"]);
    expectHollow(result, 40 * 20 * 30 - 40 * 16 * 26);
    kernel.release(result);
    kernel.release(solid);
  });

  it("opens the top and the back together", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, ["top", "back"]);
    expectHollow(result, 40 * 20 * 30 - 36 * 18 * 28);
    kernel.release(result);
    kernel.release(solid);
  });

  it("refuses a side without a flat face at its edge", () => {
    const cylinder = yUp(kernel.makeCylinder(10, 20));
    expect(() => shellSolid(kernel, cylinder, 1, ["front"])).toThrow(/no flat front face/);
    kernel.release(cylinder);
  });

  it("opens the bottom of a box like a lid", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, "bottom");
    expectHollow(result, 40 * 20 * 30 - 36 * 18 * 26);
    kernel.release(result);
    kernel.release(solid);
  });

  // Discussion #2591: a letter with a counter. Open at both ends nothing joins the wall round the outline to the
  // wall round the counter, so two pieces are the right answer, not a failure.
  it("hollows a body with a hole, open at both ends, into two separate walls", () => {
    const outer = yUp(kernel.makeBox(40, 30, 10));
    const hole = kernel.translate(yUp(kernel.makeBox(20, 10, 14)), 10, -2, -10);
    const cut = kernel.cut(outer, hole);
    const [body] = kernel.getSubShapes(cut, "solid");
    // Through the outline, not the kernel's thick solid, which ran for minutes and gave up on real lettering.
    const thickSolid = vi.spyOn(kernel, "shell");
    const result = shellSolid(kernel, body, 2, "top-bottom", "sharp");
    expect(thickSolid).not.toHaveBeenCalled();
    thickSolid.mockRestore();
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getSubShapes(result, "solid")).toHaveLength(2);
    // The outer wall of 40 x 30 and the wall round the 20 x 10 hole, both 2 mm thick and 10 mm high.
    expect(kernel.getVolume(result)).toBeCloseTo((40 * 30 - 36 * 26 + 24 * 14 - 20 * 10) * 10, 3);
  });

  it("opens top and bottom into a frame", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, "top-bottom");
    expectHollow(result, 40 * 20 * 30 - 36 * 20 * 26);
    kernel.release(result);
    kernel.release(solid);
  });

  it("closes a box on every side around a sealed cavity", () => {
    const solid = box();
    const result = shellSolid(kernel, solid, 2, "none");
    expectHollow(result, 40 * 20 * 30 - 36 * 16 * 26);
    kernel.release(result);
    kernel.release(solid);
  });

  it("turns a cylinder into a cup with its opening on top", () => {
    const solid = yUp(kernel.makeCylinder(10, 20));
    const result = shellSolid(kernel, solid, 1.5, "top");
    expect(kernel.isValid(result)).toBe(true);
    const expected = Math.PI * 10 * 10 * 20 - Math.PI * 8.5 * 8.5 * 18.5;
    expect(kernel.getVolume(result) / expected).toBeCloseTo(1, 3);
    kernel.release(result);
    kernel.release(solid);
  });

  it("calls a wall as thick as a cylinder's radius or thicker too thick, standing or lying (occt-wasm 5.24.1)", () => {
    // Standing, open on top: at the radius the outline came back as a faceted prism with a pinhole.
    const standing = yUp(kernel.makeCylinder(10, 20));
    for (const wall of [10, 12]) {
      expect(() => shellSolid(kernel, standing, wall, "top")).toThrow("The walls cannot be this thick for this body");
    }
    // Just under the radius it is still a cup.
    const cup = shellSolid(kernel, standing, 9.5, "top");
    expect(kernel.isValid(cup)).toBe(true);
    kernel.release(cup);
    kernel.release(standing);
    // Lying along the depth, open at the front: past the radius the thick solid turned the wall inside out.
    const lying = kernel.makeCylinder(10, 20);
    for (const wall of [10, 10.5, 15, 19.9]) {
      expect(() => shellSolid(kernel, lying, wall, ["front"])).toThrow("The walls cannot be this thick for this body");
    }
    kernel.release(lying);
  });

  it("hollows a sphere, which has no flat face, as a closed shell", () => {
    const solid = kernel.makeSphere(10);
    const result = shellSolid(kernel, solid, 1, "none");
    const expected = (4 / 3) * Math.PI * (10 ** 3 - 9 ** 3);
    expect(kernel.getVolume(result) / expected).toBeCloseTo(1, 2);
    kernel.release(result);
    kernel.release(solid);
  });

  it("leaves a top cut off at an angle open (Discussion #1544)", () => {
    // The box 40 x 20 x 30 with a wedge taken off its top: 20 mm high at x = 0, 12 mm at x = 40.
    const wedgeCut = kernel.makeBox(80, 60, 80);
    const tilted = kernel.translate(kernel.rotate(wedgeCut, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, -Math.atan2(8, 40)), -20, 24, -40);
    const solid = kernel.cut(box(), tilted);
    const open = shellSolid(kernel, solid, 1, "top");
    const closed = shellSolid(kernel, solid, 1, "none");
    expect(kernel.isValid(open)).toBe(true);
    // Open, it lacks the sloping lid the sealed one keeps: about 40 x 30 x 1 mm, a little more along the slope.
    const lidVolume = kernel.getVolume(closed) - kernel.getVolume(open);
    expect(lidVolume).toBeGreaterThan(38 * 28 * 1);
    expect(lidVolume).toBeLessThan(41 * 30 * 1.05);
    // The walls stay where they were.
    const bounds = kernel.getBoundingBox(open, false);
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(40, 4);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(20, 4);
    [open, closed, solid].forEach((shape) => kernel.release(shape));
  });

  it("takes the sloping face of a roof as its top only while it leans no more than 60 degrees", () => {
    // What is left of the box below a face running down at 70 degrees from its top left edge: too steep to be a top.
    const steep = kernel.rotate(kernel.makeBox(80, 80, 80), { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, -(70 * Math.PI) / 180);
    const solid = kernel.cut(box(), kernel.translate(steep, -5, 20 + 5 * Math.tan((70 * Math.PI) / 180), -40));
    expect(() => shellSolid(kernel, solid, 1, "top")).toThrow(/no flat top face/);
    kernel.release(solid);
  });

  it("explains when there is no flat face to open", () => {
    const solid = kernel.makeSphere(10);
    expect(() => shellSolid(kernel, solid, 1, "top")).toThrow(/no flat top face/);
    kernel.release(solid);
  });

  function surfaceTypes(shape: ShapeHandle) {
    const faces = kernel.getSubShapes(shape, "face");
    const types = faces.map((face) => kernel.surfaceType(face));
    faces.forEach((face) => kernel.release(face));
    return types;
  }

  // An L-shaped tray: one concave vertical edge, where the inner walls move
  // apart when they grow inward.
  function lShape() {
    return yUp(kernel.unifySameDomain(kernel.fuse(kernel.makeBox(40, 20, 20), kernel.makeBox(20, 40, 20))));
  }

  it("rounds the inner wall at a concave edge by default", () => {
    const solid = lShape();
    const result = shellSolid(kernel, solid, 3, "top");
    expect(surfaceTypes(result)).toContain("cylinder");
    kernel.release(result);
    kernel.release(solid);
  });

  it("keeps the inner wall sharp with sharp edges", () => {
    const solid = lShape();
    const round = shellSolid(kernel, solid, 3, "top", "round");
    const sharp = shellSolid(kernel, solid, 3, "top", "sharp");
    expect(kernel.isValid(sharp)).toBe(true);
    expect(surfaceTypes(sharp).every((type) => type === "plane")).toBe(true);
    // At the inner corner the sharp cavity stops at a 3 x 3 square, the
    // rounded one at a quarter circle of radius 3 - over the 17 mm cavity
    // height the sharp body keeps that difference as extra wall.
    const extraWall = (3 * 3 - (Math.PI * 3 * 3) / 4) * 17;
    expect(kernel.getVolume(sharp) - kernel.getVolume(round)).toBeCloseTo(extraWall, 1);
    const bounds = kernel.getBoundingBox(sharp, false);
    expect(bounds.xmax - bounds.xmin).toBeCloseTo(40, 4);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(20, 4);
    kernel.release(round);
    kernel.release(sharp);
    kernel.release(solid);
  });

  it("hollows a closed body with an inner corner, rounded or sharp", () => {
    // The inward offset of such a body comes back as a shell, not a solid.
    const solid = lShape();
    const round = shellSolid(kernel, solid, 3, "none", "round");
    const sharp = shellSolid(kernel, solid, 3, "none", "sharp");
    expect(kernel.isValid(round)).toBe(true);
    expect(kernel.isValid(sharp)).toBe(true);
    expect(surfaceTypes(sharp).every((type) => type === "plane")).toBe(true);
    // Closed on top and bottom, the cavity is 14 mm high.
    const extraWall = (3 * 3 - (Math.PI * 3 * 3) / 4) * 14;
    expect(kernel.getVolume(sharp) - kernel.getVolume(round)).toBeCloseTo(extraWall, 1);
    kernel.release(round);
    kernel.release(sharp);
    kernel.release(solid);
  });

  it("refuses walls too thick for the body", () => {
    const solid = box();
    // Two 16 mm walls do not fit into the 30 mm depth.
    expect(() => shellSolid(kernel, solid, 16, "top")).toThrow(/thinner wall/);
    kernel.release(solid);
  });

  it("builds sharp inner corners when the rounded ones cannot be built (forum 618422)", () => {
    // A traced outline of many short pieces defeated the arc joins at every wall thickness while sharp
    // joins worked; a kernel whose arc joins always fail stands in for it across both the 3D shell/offset
    // path (front opening) and the 2D outline path (top opening).
    const makeArcsFail = () => {
      let arcRejected = 0;
      let sharpCalls = 0;
      const proxy = new Proxy(kernel, {
        get(target, property) {
          if (property === "shell") {
            return (solid: ShapeHandle, faces: ShapeHandle[], wall: number, tolerance: number, join: JoinType) => {
              if (join === JoinType.Arc) {
                arcRejected += 1;
                throw new Error("the arc joins failed");
              }
              sharpCalls += 1;
              return target.shell(solid, faces, wall, tolerance, join);
            };
          }
          if (property === "offset") {
            return (solid: ShapeHandle, distance: number, tolerance: number, join: JoinType) => {
              if (join === JoinType.Arc) {
                arcRejected += 1;
                throw new Error("the arc joins failed");
              }
              sharpCalls += 1;
              return target.offset(solid, distance, tolerance, join);
            };
          }
          if (property === "offsetWire2D") {
            return (wire: ShapeHandle, distance: number, join: JoinType) => {
              if (join === JoinType.Arc) {
                arcRejected += 1;
                throw new Error("the arc joins failed");
              }
              sharpCalls += 1;
              return target.offsetWire2D(wire, distance, join);
            };
          }
          const value = Reflect.get(target, property) as unknown;
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      return { proxy, counts: () => ({ arcRejected, sharpCalls }) };
    };
    const solid = lShape();
    try {
      for (const openings of [["front"] as const, "top" as const]) {
        const { proxy, counts } = makeArcsFail();
        const result = shellSolid(proxy, solid, 3, Array.isArray(openings) ? [...openings] : openings, "round");
        const sharp = shellSolid(kernel, solid, 3, Array.isArray(openings) ? [...openings] : openings, "sharp");
        try {
          const { arcRejected, sharpCalls } = counts();
          expect(arcRejected, String(openings)).toBeGreaterThan(0);
          expect(sharpCalls, String(openings)).toBeGreaterThan(0);
          expect(kernel.isValid(result), String(openings)).toBe(true);
          const types = surfaceTypes(result);
          expect(types.length, String(openings)).toBeGreaterThan(0);
          expect(types.every((type) => type === "plane"), String(openings)).toBe(true);
          expect(kernel.getVolume(result), String(openings)).toBeCloseTo(kernel.getVolume(sharp), 2);
        } finally {
          kernel.release(result);
          kernel.release(sharp);
        }
      }
    } finally {
      kernel.release(solid);
    }
  });

  it("takes sliver faces out of the body before hollowing it (forum 618422)", () => {
    // A box 40 x 20 x 30 whose top is cut into a big face and a strip 0.005 mm wide, as a mesh
    // that overlapped a little leaves it.
    const quad = (points: Array<[number, number, number]>) =>
      kernel.makeFace(kernel.makeWire(points.map((from, index) => {
        const to = points[(index + 1) % points.length];
        return kernel.makeLineEdge({ x: from[0], y: from[1], z: from[2] }, { x: to[0], y: to[1], z: to[2] });
      })));
    const strip = 29.995;
    const faces = [
      quad([[0, 0, 0], [40, 0, 0], [40, 0, 30], [0, 0, 30]]),
      quad([[0, 20, 0], [40, 20, 0], [40, 20, strip], [0, 20, strip]]),
      quad([[0, 20, strip], [40, 20, strip], [40, 20, 30], [0, 20, 30]]),
      quad([[0, 0, 0], [40, 0, 0], [40, 20, 0], [0, 20, 0]]),
      quad([[0, 0, 30], [40, 0, 30], [40, 20, 30], [0, 20, 30]]),
      quad([[0, 0, 0], [0, 0, 30], [0, 20, 30], [0, 20, strip], [0, 20, 0]]),
      quad([[40, 0, 0], [40, 0, 30], [40, 20, 30], [40, 20, strip], [40, 20, 0]]),
    ];
    const body = kernel.fixFaceOrientations(kernel.sewAndSolidify(faces, 1e-6));
    expect(kernel.isSolid(body)).toBe(true);
    expect(kernel.getSubShapes(body, "face")).toHaveLength(7);

    let cleaned = 0;
    const watching = new Proxy(kernel, {
      get(target, property) {
        if (property === "defeature") {
          return (shape: ShapeHandle, remove: ShapeHandle[], tolerance: number) => {
            cleaned += remove.length;
            return target.defeature(shape, remove, tolerance);
          };
        }
        const value = Reflect.get(target, property) as unknown;
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    // Open at the front the thick solid builds it, and the strip is taken out first.
    const result = shellSolid(watching, body, 2, ["front"]);
    expect(cleaned).toBe(1);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result)).toBeCloseTo(40 * 20 * 30 - 36 * 16 * 28, 1);
    kernel.release(result);
    // Open at the top it is an upright prism, hollowed through its outline strip and all (Discussion #1615).
    cleaned = 0;
    const throughOutline = shellSolid(watching, body, 2, "top");
    expect(cleaned).toBe(0);
    expect(kernel.isValid(throughOutline)).toBe(true);
    expect(kernel.getVolume(throughOutline)).toBeCloseTo(40 * 20 * 30 - 36 * 18 * 26, 1);
    kernel.release(throughOutline);
    kernel.release(body);
  });

  it("does not blame the wall when the body cannot be hollowed at all (forum 618422)", () => {
    // Two boxes that touch along one edge only: no solid the kernel can shell, whatever the wall.
    const joined = kernel.fuse(kernel.makeBox(20, 20, 20), kernel.translate(kernel.makeBox(20, 20, 20), 20, 20, 0));
    for (const wall of [0.2, 1]) {
      expect(() => shellSolid(kernel, joined, wall, "top")).toThrow(/cannot be hollowed with any wall thickness/);
      expect(() => shellSolid(kernel, joined, wall, "top")).not.toThrow(/thinner wall/);
    }
    kernel.release(joined);
  });

  // #302: a block 20 x 10 x 20 with a pocket 10 x 10 and 5 deep from the top. The top face is a ring
  // round the pocket; the kernel's thick solid cannot leave a face like that open, so the body is
  // grown over it and hollowed from its inward offset.
  function blockWithPocket(depthOfPocket: number) {
    const block = yUp(kernel.makeBox(20, 20, 10));
    const pocket = yUp(kernel.translate(kernel.makeBox(10, 10, 10), 5, 5, 10 - depthOfPocket));
    const cut = kernel.cut(block, pocket);
    kernel.release(block);
    kernel.release(pocket);
    return cut;
  }

  it("leaves the top open on a block with a blind pocket (#302)", () => {
    const body = blockWithPocket(5);
    const result = shellSolid(kernel, body, 1.5, "top", "sharp");
    expect(kernel.isValid(result)).toBe(true);
    // The cavity: a ring 17 x 17 minus 13 x 13 up to the open top (8.5 high), and 13 x 13 under the pocket (2 high).
    const cavity = (17 * 17 - 13 * 13) * 8.5 + 13 * 13 * 2;
    expect(kernel.getVolume(result)).toBeCloseTo(20 * 20 * 10 - 10 * 10 * 5 - cavity, 3);
    const bounds = kernel.getBoundingBox(result, false);
    expect(bounds.ymax - bounds.ymin).toBeCloseTo(10, 4);
    kernel.release(result);
    kernel.release(body);
  });

  it("hollows a block with a pocket from any side it can be opened on, and through a hole", () => {
    const body = blockWithPocket(5);
    for (const openings of ["bottom", "top-bottom", "none"] as const) {
      const result = shellSolid(kernel, body, 1, openings);
      expect(kernel.isValid(result)).toBe(true);
      expect(kernel.getVolume(result)).toBeGreaterThan(0);
      expect(kernel.getVolume(result)).toBeLessThan(kernel.getVolume(body));
      kernel.release(result);
    }
    kernel.release(body);
    // A pocket right through the block: a square tube, open at the top.
    const tube = blockWithPocket(10);
    const result = shellSolid(kernel, tube, 1.5, "top");
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result)).toBeLessThan(kernel.getVolume(tube));
    kernel.release(result);
    kernel.release(tube);
  });

  it("hollows a prism whose outline of short pieces runs into a sharp corner (Making Layers, mail 08.11.2026)", () => {
    // A box with an oval of 156 straight pieces on its end, the oval cut off where the box's side runs on: the cut
    // makes a sharp corner among pieces 0.7 mm long. From a 1.5 mm wall on, the thick solid lost faces there and
    // handed the body back untouched; the reporter's STL failed the same way at 2 mm. The editor rebuilds such an STL
    // with arcs first (exactSolidFromMesh), and on that body the thick solid did not come back at all.
    const segments = 156;
    const oval = Array.from({ length: segments }, (_, index) => {
      const angle = (2 * Math.PI * index) / segments;
      return { x: 22 + 18.18 * Math.cos(angle), y: 78.5 + 23.75 * Math.sin(angle), z: 0 };
    });
    const ovalPrism = kernel.extrude(kernel.makeFace(kernel.makeWire(oval.map((point, index) => kernel.makeLineEdge(point, oval[(index + 1) % segments])))), 0, 0, 50);
    const block = kernel.makeBoxFromCorners({ x: -1, y: 0, z: 0 }, { x: 32.8, y: 71.25, z: 50 });
    const keep = kernel.makeBoxFromCorners({ x: -10, y: -10, z: -1 }, { x: 32.8, y: 120, z: 51 });
    const solids = kernel.getSubShapes(kernel.unifySameDomain(kernel.common(kernel.fuse(block, ovalPrism), keep)), "solid");
    expect(solids).toHaveLength(1);
    const pieces = yUp(solids[0]);
    const mesh = kernel.meshShape(pieces, { linearDeflection: 0.01, angularDeflection: 0.5 });
    const rebuilt = exactSolidFromMesh(kernel, mesh.positions, mesh.indices, { budgetMs: 6000 });
    expect(rebuilt).not.toBeNull();
    expect(rebuilt!.report.cylinder).toBeGreaterThan(0);
    for (const [label, body] of [["straight pieces", pieces], ["rebuilt with arcs", rebuilt!.solid]] as const) {
      const volume = kernel.getVolume(body);
      for (const [openings, edges] of [["top", "round"], ["top", "sharp"], ["top-bottom", "round"], ["none", "round"]] as const) {
        const result = shellSolid(kernel, body, 2, openings, edges);
        const name = `${label}, ${openings} ${edges}`;
        expect(kernel.isValid(result), name).toBe(true);
        // A 2 mm wall round about 280 mm of outline, 50 mm high, and a floor or lid where they stay: a fifth to a
        // quarter of the body, by far not all of it.
        expect(kernel.getVolume(result), name).toBeGreaterThan(volume * 0.12);
        expect(kernel.getVolume(result), name).toBeLessThan(volume * 0.3);
        // The outside stays where it was (an outline of arcs is sampled within 0.01 mm where it must be).
        const bounds = kernel.getBoundingBox(result, false);
        const before = kernel.getBoundingBox(body, false);
        expect(bounds.xmax - bounds.xmin, name).toBeCloseTo(before.xmax - before.xmin, 1);
        expect(bounds.ymax - bounds.ymin, name).toBeCloseTo(before.ymax - before.ymin, 3);
        expect(bounds.zmax - bounds.zmin, name).toBeCloseTo(before.zmax - before.zmin, 1);
        kernel.release(result);
      }
      // Too thick a wall is still refused as such.
      expect(() => shellSolid(kernel, body, 17, "top"), label).toThrow(/thinner wall/);
    }
    kernel.release(rebuilt!.solid);
    kernel.release(pieces);
  });

  // #1521: a box rounded by 1 mm with 2 mm walls. The cavity's roundings would shrink below nothing;
  // the kernel's offset came back turned inside out or in loose pieces. Inside such a wall the box
  // is hollowed as if its edges were sharp, and the outside keeps its roundings.
  // Two 20 x 20 rooms joined by a neck 2 mm wide, 10 mm tall: with a wall of 1.5 mm the neck is solid and the
  // outline moved inward comes back as two wires.
  const DUMBBELL: Array<[number, number]> = [[0, 0], [20, 0], [20, 9], [30, 9], [30, 0], [50, 0], [50, 20], [30, 20], [30, 11], [20, 11], [20, 20], [0, 20]];
  function prismOf(outline: Array<[number, number]>, holes: Array<Array<[number, number]>> = []) {
    const faceOf = (points: Array<[number, number]>) =>
      kernel.makeFace(kernel.makeWire(points.map(([x, z], index) => {
        const [nx, nz] = points[(index + 1) % points.length];
        return kernel.makeLineEdge({ x, y: 0, z }, { x: nx, y: 0, z: nz });
      })));
    const face = holes.reduce((whole, hole) => kernel.cut(whole, faceOf(hole)), faceOf(outline));
    return kernel.extrude(face, 0, 10, 0);
  }

  it("hollows a body whose neck is thinner than two walls into its separate rooms (round 15)", () => {
    // With round edges each room reaches a little way into the neck's mouth, as far as it is 1.5 mm from both of
    // the neck's corners; with sharp ones the wall runs straight past it.
    const square = 2 * 17 * 17;
    const rooms = square + 4 * (1.5 - (Math.sqrt(1.25) / 2 + 1.125 * Math.asin(1 / 1.5)));
    for (const edges of ["round", "sharp"] as const) {
      const tray = shellSolid(kernel, prismOf(DUMBBELL), 1.5, "top", edges);
      expect(kernel.isValid(tray)).toBe(true);
      expect(kernel.getSubShapes(tray, "solid").length).toBeLessThanOrEqual(1);
      // 820 mm2 of outline, two rooms of 17 x 17 above a floor of 1.5 mm.
      expect(kernel.getVolume(tray)).toBeCloseTo(820 * 10 - (edges === "round" ? rooms : square) * 8.5, 2);
    }
    const closed = shellSolid(kernel, prismOf(DUMBBELL), 1.5, "none");
    expect(kernel.getVolume(closed)).toBeCloseTo(820 * 10 - rooms * 7, 2);
    // A post in each room keeps its wall, and so does one in the neck's own room only.
    const posts = prismOf(DUMBBELL, [[[8, 8], [12, 8], [12, 12], [8, 12]], [[38, 8], [42, 8], [42, 12], [38, 12]]]);
    const around = shellSolid(kernel, posts, 1.5, "top", "sharp");
    expect(kernel.isValid(around)).toBe(true);
    expect(kernel.getVolume(around)).toBeCloseTo((820 - 32) * 10 - (square - 2 * 7 * 7) * 8.5, 2);
    // A wall the rooms have no place for is still too thick.
    expect(() => shellSolid(kernel, prismOf(DUMBBELL), 10.5, "top")).toThrow(/cannot be this thick/);
    // The other way round: a channel around a post that a bridge 2 mm wide holds. The wall around the channel closes
    // over the bridge, and the post behind it is a room of its own, 17 x 17.
    const channel: Array<[number, number]> = [[10, 10], [50, 10], [50, 29], [40, 29], [40, 20], [20, 20], [20, 40], [40, 40], [40, 31], [50, 31], [50, 50], [10, 50]];
    const plate = prismOf([[0, 0], [60, 0], [60, 60], [0, 60]], [channel]);
    const bridged = shellSolid(kernel, plate, 1.5, "top", "sharp");
    expect(kernel.isValid(bridged)).toBe(true);
    expect(kernel.getVolume(bridged)).toBeCloseTo((3600 - 1180) * 10 - (57 * 57 - 43 * 43 + 17 * 17) * 8.5, 2);
  });

  it("hollows a box whose rounded edges are thinner than the wall, closed and open at the bottom", () => {
    const box = kernel.makeBox(160, 50, 185);
    const rounded = kernel.fillet(box, kernel.getSubShapes(box, "edge"), 1);
    const outside = kernel.getVolume(rounded);
    const closed = shellSolid(kernel, rounded, 2, "none");
    expect(kernel.isValid(closed)).toBe(true);
    expect(kernel.getVolume(closed)).toBeCloseTo(outside - 156 * 46 * 181, 0);
    const open = shellSolid(kernel, rounded, 2, "bottom");
    expect(kernel.isValid(open)).toBe(true);
    expect(kernel.subShapeCount(open, "shell")).toBe(1);
    expect(kernel.getVolume(open)).toBeCloseTo(outside - 156 * 48 * 181, 0);
    [open, closed, rounded, box].forEach((handle) => kernel.release(handle));
  });

  // #2172: a box with rounded edges, cut in two, the half laid down with its rounded side up and that side left open.
  // The rounding (3 mm) is wider than the wall (2 mm), so nothing is taken off it. The kernel's thick solid takes no
  // opening with a rounding all round it, and the body grown over the open face came back from its offset only now
  // and then: the same body was hollowed, refused as too thick, and hollowed again.
  it("hollows a box whose rounded side is left open, the same every time (#2172)", () => {
    const box = yUp(kernel.makeBox(370, 81, 17));
    const rounded = kernel.fillet(box, kernel.getSubShapes(box, "edge").filter((edge) => kernel.getBoundingBox(edge).ymax > 16.99), 3);
    const outside = kernel.getVolume(rounded);
    const volumes: number[] = [];
    for (let round = 0; round < 6; round += 1) {
      const open = shellSolid(kernel, rounded, 2, "top");
      expect(kernel.isValid(open)).toBe(true);
      expect(kernel.subShapeCount(open, "solid")).toBe(1);
      // One shell: the cavity is not sealed inside the body, as the thick solid leaves it here.
      expect(kernel.subShapeCount(open, "shell")).toBe(1);
      volumes.push(kernel.getVolume(open));
      // Open over the flat of the top, down to the floor; the wall keeps its 2 mm under the rounding and at the side.
      expect(kernel.containsPoint(open, { x: 185, y: 16.9, z: -40.5 })).toBe(false);
      expect(kernel.containsPoint(open, { x: 185, y: 2.5, z: -40.5 })).toBe(false);
      expect(kernel.containsPoint(open, { x: 185, y: 1, z: -40.5 })).toBe(true);
      expect(kernel.containsPoint(open, { x: 185, y: 8, z: -1 })).toBe(true);
      expect(kernel.containsPoint(open, { x: 185, y: 8, z: -2.5 })).toBe(false);
      expect(kernel.containsPoint(open, { x: 185, y: 15.5, z: -1.5 })).toBe(true);
      const bounds = kernel.getBoundingBox(open, false);
      expect(bounds.ymax - bounds.ymin).toBeCloseTo(17, 4);
      kernel.release(open);
    }
    volumes.forEach((volume) => expect(volume).toBeCloseTo(volumes[0], 3));
    expect(volumes[0]).toBeLessThan(outside * 0.2);
    [rounded, box].forEach((handle) => kernel.release(handle));
  });

  it("hollows the enclosure from the report, with its groove and notch, open at the bottom", () => {
    const box = kernel.makeBox(160, 50, 185);
    const rounded = kernel.fillet(box, kernel.getSubShapes(box, "edge"), 1);
    const groove = kernel.makeBoxFromCorners({ x: 60, y: 42, z: -1 }, { x: 100, y: 51, z: 186 });
    const notch = kernel.makeBoxFromCorners({ x: 60, y: 22.5, z: 158 }, { x: 100, y: 51, z: 186 });
    const grooved = kernel.cut(rounded, groove);
    const body = kernel.cut(grooved, notch);
    const open = shellSolid(kernel, body, 2, "bottom");
    expect(kernel.isValid(open)).toBe(true);
    expect(kernel.subShapeCount(open, "solid")).toBe(1);
    expect(kernel.getVolume(open)).toBeLessThan(kernel.getVolume(body) * 0.2);
    [open, body, grooved, notch, groove, rounded, box].forEach((handle) => kernel.release(handle));
  });

  it("hollows a flat figure whose STL sampled its top and bottom outlines apart (Discussion #1615)", () => {
    // A lobed outline 10 mm high, sampled with 150 points below and 170 on top, so the sides are single triangles
    // leaning a little each way, as in the reporter's STL; two points 0.0009 mm apart on the bottom leave slivers.
    const radius = (angle: number) => 30 + 6 * Math.cos(5 * angle);
    const ring = (count: number, height: number, extra: number[] = []) => [...Array.from({ length: count }, (_, index) => (2 * Math.PI * (index + 0.37 * (height > 0 ? 1 : 0))) / count), ...extra]
      .sort((a, b) => a - b)
      .map((angle) => ({ angle, point: [radius(angle) * Math.cos(angle), height, radius(angle) * Math.sin(angle)] as [number, number, number] }));
    const bottom = ring(150, 0, [(2 * Math.PI * 40) / 150 + 0.0009 / 30]);
    const top = ring(170, 10);
    const triangles: Array<[number, number, number][]> = [];
    const facing = (corners: [number, number, number][], outward: [number, number, number]) => {
      const [a, b, c] = corners;
      const normal = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      triangles.push(normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2] >= 0 ? corners : [a, c, b]);
    };
    for (const [points, height, up] of [[bottom, 0, -1], [top, 10, 1]] as const) {
      points.forEach(({ point }, index) => facing([[0, height, 0], point, points[(index + 1) % points.length].point], [0, up, 0]));
    }
    // The sides: the two rings zipped together by angle.
    let below = 0;
    let above = 0;
    while (below < bottom.length || above < top.length) {
      const nextBelow = below < bottom.length ? bottom[(below + 1) % bottom.length].angle + (below + 1 >= bottom.length ? 2 * Math.PI : 0) : Infinity;
      const nextAbove = above < top.length ? top[(above + 1) % top.length].angle + (above + 1 >= top.length ? 2 * Math.PI : 0) : Infinity;
      const b = bottom[below % bottom.length].point;
      const t = top[above % top.length].point;
      const out: [number, number, number] = [b[0] + t[0], 0, b[2] + t[2]];
      if (nextBelow <= nextAbove) {
        facing([b, bottom[(below + 1) % bottom.length].point, t], out);
        below += 1;
      } else {
        facing([b, top[(above + 1) % top.length].point, t], out);
        above += 1;
      }
    }
    const stl = ["solid figure", ...triangles.map((corners) => `facet normal 0 0 0\nouter loop\n${corners.map((p) => `vertex ${p.join(" ")}`).join("\n")}\nendloop\nendfacet`), "endsolid figure"].join("\n");
    // As the editor's CAD worker builds a mesh body: the triangles sewn into one solid, flat faces joined.
    const faces = kernel.getSubShapes(kernel.importStl(stl), "face");
    let body = kernel.unifySameDomain(kernel.removeDegenerateEdges(kernel.fixFaceOrientations(kernel.fixShape(kernel.sewAndSolidify(faces, 1e-5)))));
    if (kernel.isSolid(body)) body = kernel.healSolid(body, 1e-5);
    expect(kernel.isSolid(body)).toBe(true);
    expect(kernel.isValid(body)).toBe(true);
    const volume = kernel.getVolume(body);
    const before = kernel.getBoundingBox(body, false);
    for (const [openings, edges] of [["top", "round"], ["top", "sharp"], ["top-bottom", "round"]] as const) {
      const result = shellSolid(kernel, body, 2, openings, edges);
      const name = `${openings} ${edges}`;
      expect(kernel.isValid(result), name).toBe(true);
      expect(kernel.subShapeCount(result, "solid"), name).toBe(1);
      // About 200 mm of outline with a 2 mm wall, 10 mm high, and a 2 mm floor where it stays.
      expect(kernel.getVolume(result), name).toBeGreaterThan(volume * 0.15);
      expect(kernel.getVolume(result), name).toBeLessThan(volume * 0.45);
      // The outside is the body's own: cut as it is, not stood up from its bottom.
      const bounds = kernel.getBoundingBox(result, false);
      for (const axis of ["x", "y", "z"] as const) {
        expect(bounds[`${axis}min`], name).toBeCloseTo(before[`${axis}min`], 4);
        expect(bounds[`${axis}max`], name).toBeCloseTo(before[`${axis}max`], 4);
      }
      kernel.release(result);
    }
    kernel.release(body);
  });

  it("hollows a slightly tipped box or cylinder along its own sides (#3043)", () => {
    const tilt = (shape: ShapeHandle, degX: number, degZ: number) => {
      let cur = shape;
      if (degX) {
        const next = kernel.rotate(cur, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, (degX * Math.PI) / 180);
        kernel.release(cur);
        cur = next;
      }
      if (degZ) {
        const next = kernel.rotate(cur, { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } }, (degZ * Math.PI) / 180);
        kernel.release(cur);
        cur = next;
      }
      return cur;
    };

    const expectedBox = 20 * 20 * 20 - 16 * 16 * 18;
    const expectedCylinder = Math.PI * 10 * 10 * 20 - Math.PI * 8 * 8 * 18;
    for (const degrees of [5, 10, 15, 18]) {
      const tippedBox = tilt(yUp(kernel.makeBox(20, 20, 20)), 0, degrees);
      const hollowedBox = shellSolid(kernel, tippedBox, 2, "top");
      expect(kernel.isValid(hollowedBox), `box ${degrees}°`).toBe(true);
      expect(kernel.subShapeCount(hollowedBox, "solid"), `box ${degrees}°`).toBe(1);
      expect(kernel.getVolume(hollowedBox), `box ${degrees}°`).toBeCloseTo(expectedBox, 1);

      const tippedCylinder = tilt(yUp(kernel.makeCylinder(10, 20)), 0, degrees);
      const hollowedCylinder = shellSolid(kernel, tippedCylinder, 2, "top");
      expect(kernel.isValid(hollowedCylinder), `cylinder ${degrees}°`).toBe(true);
      expect(kernel.subShapeCount(hollowedCylinder, "solid"), `cylinder ${degrees}°`).toBe(1);
      expect(kernel.getVolume(hollowedCylinder), `cylinder ${degrees}°`).toBeCloseTo(expectedCylinder, 1);

      [tippedBox, hollowedBox, tippedCylinder, hollowedCylinder].forEach((handle) => kernel.release(handle));
    }

    // A taller body tilted on two axes stayed inside shellBelowSlopedTop's slice range past 20° too.
    const tall = tilt(yUp(kernel.makeBox(20, 20, 60)), 12, 8);
    const hollowedTall = shellSolid(kernel, tall, 2, "top");
    expect(kernel.isValid(hollowedTall)).toBe(true);
    expect(kernel.subShapeCount(hollowedTall, "solid")).toBe(1);
    expect(kernel.getVolume(hollowedTall)).toBeCloseTo(20 * 20 * 60 - 16 * 16 * 58, 1);
    [tall, hollowedTall].forEach((handle) => kernel.release(handle));
  });

  it("hollows a leaning prism with a flat bottom and sloped top along its leaning walls (#3043)", () => {
    // A tilted 20 x 20 x 40 box trimmed flat at y = 0 and sloped at the top: flat bottom, sloped top, leaning walls.
    // Its horizontal slices have identical area at every height, so area alone would mistake it for an upright prism.
    const raw = kernel.rotate(
      yUp(kernel.makeBox(20, 20, 40)),
      { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } },
      (12 * Math.PI) / 180,
    );
    const cutBottom = kernel.translate(kernel.makeBox(120, 40, 120), -60, -34, -60);
    const body = kernel.cut(raw, cutBottom);
    const hollowed = shellSolid(kernel, body, 2, "top");
    const closed = shellSolid(kernel, body, 2, "none");
    expect(kernel.isValid(hollowed)).toBe(true);
    expect(kernel.subShapeCount(hollowed, "solid")).toBe(1);
    // Opening the tilted top removes only its ~20 x 20 x 2 mm lid (not a vertical punch out the side wall).
    const lid = kernel.getVolume(closed) - kernel.getVolume(hollowed);
    expect(lid).toBeGreaterThan(15 * 15 * 2);
    expect(lid).toBeLessThan(21 * 21 * 2.2);
    [raw, cutBottom, body, hollowed, closed].forEach((handle) => kernel.release(handle));
  });
});
