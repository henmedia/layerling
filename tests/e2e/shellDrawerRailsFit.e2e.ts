import { beforeAll, describe, expect, it } from "vitest";
import { orientedFaceNormal, shellOpeningFacesBySide } from "@/lib/cadShell";
import { RAILS_NO_ROOM_MESSAGE, SHELL_RAIL_KINDS, SHELL_RAIL_LIFT, shellDrawerMouth, shellRailSeat } from "@/lib/shellRailLimits";
import { SHELL_INSERT_FRONT, SHELL_INSERT_FRONT_GAP } from "@/lib/shellInsert";
import type { ShellSide } from "@/types/layerling";
import { drawerBench, type DrawerBench, type DrawerCase, type EdgeBounds } from "./drawerBench";

/*
 * A drawer and its rails go by the same box (Discussion #2953, found reviewing PR #2985): the same open side, the same
 * height, the same floor, also where the box is not a plain upright one. In every case the drawer runs into nothing on
 * its way out, lies on its rails and is held between them.
 */

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
const OPENINGS: ShellSide[][] = [["front"], ["top", "front"]];

describe("a drawer fits the rails of its box (PR #2985)", () => {
  let bench: DrawerBench;
  beforeAll(async () => {
    bench = await drawerBench();
  });

  function fits(given: DrawerCase, what: string) {
    const made = bench.fitted(given);
    expect(made.overlap, `${what}: in the way`).toBeLessThan(0.05);
    expect(made.rests, `${what}: lies on its rails`).toBeGreaterThan(20);
    expect(made.kept, `${what}: held between them`).toBeGreaterThan(1);
    expect(made.sound, `${what}: one sound piece`).toBe(true);
    return made;
  }
  const topEdges = (edge: EdgeBounds) => near(edge.ymin, 40);

  it("at its sides under a rounded edge across the top of the mouth", () => {
    for (const openings of OPENINGS) for (const radius of [6, 8]) {
      fits({ original: bench.rounded(bench.block(100, 40, 70), radius, topEdges), openings, rails: { kind: "sides", size: 4 } }, `${openings} rounded by ${radius}`);
    }
  });

  it("at its sides under a lid whose lip goes deeper than an ordinary one, made after the box", () => {
    for (const lidRoom of [8, 12, 18]) {
      const { drawer } = fits({ original: bench.block(100, 40, 70), openings: ["top", "front"], rails: { kind: "sides", size: 4 }, drawer: { lidRoom } }, `room ${lidRoom}`);
      expect(drawer.boundingBox().max[1]).toBeCloseTo(40 - lidRoom, 1);
    }
    // So deep that no runner is left over the rail: refused, not made to miss it.
    expect(() => bench.fitted({ original: bench.block(100, 40, 70), openings: ["top", "front"], rails: { kind: "sides", size: 4 }, drawer: { lidRoom: 24 } })).toThrow("railNoRoom");
  });

  it("in a box turned by any angle, known or part of its body by now, and with a front along it", () => {
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [45, -135, 35, 1.5]) for (const openings of [["front"], ["left"]] as ShellSide[][]) {
      const original = bench.turned(bench.block(100, 40, 70), degrees);
      const face = shellOpeningFacesBySide(bench.cad, original, bench.cad.getSubShapes(original, "face"), openings).get(openings[0])![0];
      const out = orientedFaceNormal(bench.cad, face, bench.cad.getSurfaceCenterOfMass(face));
      for (const angle of [degrees, undefined]) {
        const { drawer } = fits({ original, openings, way: [out.x, out.z], rails: { kind, size: 4, ...(angle !== undefined ? { angle } : {}) }, drawer: { front: "flat" } }, `${kind} ${openings} at ${degrees}, told ${angle}`);
        // Seen along the box, the front stands before its face and is no thicker for the turn.
        const turn = (Math.atan2(out.x, out.z) * 180) / Math.PI;
        const deep = Math.abs(out.x * Math.cos((degrees * Math.PI) / 180) - out.z * Math.sin((degrees * Math.PI) / 180)) > 0.5 ? 100 : 70;
        expect(drawer.rotate([0, -turn, 0]).boundingBox().max[2]).toBeCloseTo(deep / 2 + SHELL_INSERT_FRONT_GAP + SHELL_INSERT_FRONT, 1);
      }
    }
  }, 240000);

  it("offers rails for the side hollowing really opens in a turned box", () => {
    for (const [width, depth] of [[100, 24], [24, 100]]) for (let degrees = -178; degrees < 180; degrees += 11) for (const side of ["front", "left", "right", "back"] as ShellSide[]) {
      const original = bench.turned(bench.block(width, 40, depth), degrees);
      const face = shellOpeningFacesBySide(bench.cad, original, bench.cad.getSubShapes(original, "face"), [side]).get(side)![0];
      const area = bench.cad.getSurfaceArea(face);
      expect(shellDrawerMouth([side], width, depth, degrees), `${width} x ${depth}, ${side} at ${degrees}`).toBe(Math.round(area / 40));
    }
  });

  it("on rails under it in a box less deep than the sill", () => {
    for (const [depth, size] of [[8, 6], [8, 10], [10, 10], [12, 10]]) {
      const { drawer } = fits({ original: bench.block(60, 30, depth), openings: ["top", "front"], rails: { kind: "under", size } }, `${depth} deep, rails ${size}`);
      expect(drawer.boundingBox().min[1]).toBeCloseTo(2 + SHELL_RAIL_LIFT, 1);
    }
    expect(() => bench.boxFor({ original: bench.block(60, 30, 3), wall: 1.2, openings: ["front"], rails: { kind: "under", size: 4 } })).toThrow(RAILS_NO_ROOM_MESSAGE);
  });

  it("in a box whose walls lean, with and without a front", () => {
    const { rectangle } = bench;
    for (const [name, low, high] of [["narrower at the top", rectangle(100, 75), rectangle(80, 60)], ["wider at the top", rectangle(80, 60), rectangle(100, 75)], ["leaning at the sides alone", rectangle(100, 60), rectangle(80, 60)]] as const) {
      for (const kind of SHELL_RAIL_KINDS) for (const openings of OPENINGS) for (const front of [undefined, "flat"] as const) {
        const { drawer } = fits({ original: bench.lofted(low, high, 40), openings, rails: { kind, size: 4 }, drawer: { front } }, `${name}, ${kind}, ${openings}, ${front}`);
        const bounds = drawer.boundingBox();
        // The front covers the box from side to side where it is widest over the drawer's foot.
        if (front) expect(bounds.max[0] - bounds.min[0]).toBeGreaterThan(97.5);
      }
    }
  }, 240000);

  it("between its rails, low in a box that is narrower at its open top", () => {
    for (const side of ["front", "right"] as ShellSide[]) for (const kind of SHELL_RAIL_KINDS) {
      const original = bench.lofted(bench.rectangle(99.8, 59.2), bench.rectangle(79.84, 47.36), 54.1);
      fits({ original, openings: ["top", side], edges: "sharp", rails: { kind, size: 4, height: 25 } }, `${side}, ${kind}`);
    }
    // The sill a steep side keeps at the foot of its mouth stops a drawer that lies lower than it, and is named as what does.
    const steep = bench.lofted(bench.rectangle(100, 75), bench.rectangle(80, 60), 40);
    expect(() => bench.fitted({ original: steep, openings: ["left"], rails: { kind: "sides", size: 4 } })).toThrow("lipped");
  });

  it("inside a box with a notch in its outline, not in the notch", () => {
    for (const [w, h, d, degrees] of [[112.1, 17.3, 48.8, 0], [112.1, 17.3, 48.8, 45], [100, 40, 80, 20]]) for (const kind of SHELL_RAIL_KINDS) for (const front of [undefined, "bevel"] as const) {
      const original = bench.turned(bench.prism([[-w / 2, d / 2], [w / 4, d / 2], [w / 4, 0], [w / 2, 0], [w / 2, -d / 2], [-w / 2, -d / 2]], h), degrees);
      const way: [number, number] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
      const { drawer } = fits({ original, openings: ["top", "front"], wall: 5, edges: "sharp", way, rails: { kind, size: 2, angle: degrees }, drawer: { front } }, `${kind} at ${degrees}, ${front}`);
      expect(drawer.boundingBox().min[1]).toBeGreaterThan(5);
    }
  });

  it("on the floor itself where the inside is rounded nearly all the way across", () => {
    for (const wall of [0.8, 1.2]) for (const kind of SHELL_RAIL_KINDS) {
      const original = bench.rounded(bench.block(28, 40, 50), 10, (edge) => near(edge.ymax, 0) && near(edge.zmax - edge.zmin, 50));
      const { drawer } = fits({ original, openings: ["front"], wall, rails: { kind, size: 2 } }, `wall ${wall}, ${kind}`);
      expect(Math.abs(drawer.boundingBox().min[1] - wall - shellRailSeat(kind)), `wall ${wall}, ${kind}`).toBeLessThan(0.06);
    }
  });

  it("past the posts of a lid in the corners of the box", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      const given: DrawerCase = { original: bench.block(100, 40, 70), openings: ["top", "front"], rails: { kind, size: 4 } };
      let also = bench.boxFor(given).body;
      for (const x of [-45.5, 45.5]) for (const z of [-30.5, 30.5]) also = also.add(bench.kernel.Manifold.cube([5, 38, 5], true).translate([x, 20, z]));
      const { drawer } = bench.fitted({ ...given, drawer: { also } });
      expect(bench.inTheWay(drawer, also, [0, 1]), kind).toBeLessThan(0.05);
    }
  });

  it("in a box whose edges were rounded after it was hollowed", () => {
    for (const openings of OPENINGS) {
      fits({ original: bench.block(100, 40, 70), openings, rails: { kind: "sides", size: 4 }, after: (box) => bench.rounded(box, 1.2, (edge) => near(edge.ymin, 40) && near(edge.zmin, 35)) }, `${openings}`);
    }
  });

  it("cuts a notch into the lowest front that takes a handle, 9 mm", () => {
    const { body } = bench.boxFor({ original: bench.block(100, 40, 70), openings: ["top", "front"] });
    for (const height of [9, 9.5, 9.9, 10]) {
      const made = bench.fitted({ original: bench.block(100, 40, 70), openings: ["top", "front"], drawer: { height, knob: "notch" } });
      expect(made.knob).toBeGreaterThanOrEqual(4.5);
      expect(bench.inTheWay(made.drawer, body, [0, 1])).toBeLessThan(0.05);
    }
    expect(() => bench.fitted({ original: bench.block(100, 40, 70), openings: ["top", "front"], drawer: { height: 8.5, knob: "notch" } })).toThrow("knobNoRoom");
  });

  it("keeps the wall of a cup as thick on a narrow drawer", () => {
    for (const [width, knobSize] of [[18, 40], [24, 30], [100, 16]]) {
      const { drawer } = bench.fitted({ original: bench.block(width, 60, 50), openings: ["front"], drawer: { knob: "cup", knobSize } });
      // Through the middle of the handle, a third of the way down from its top: from its outside straight in to the hollow.
      const cut = drawer.slice(25.4).toPolygons().flat().map(([x]) => x);
      expect(cut.length).toBeGreaterThan(0);
      const level = 31 + knobSize / 6;
      const probe = bench.kernel.Manifold.cube([0.02, 0.02, 60]).translate([0, level, 25]);
      const wall = drawer.intersect(probe).volume() / (0.02 * 0.02);
      expect(wall, `${width} wide, cup ${knobSize}`).toBeGreaterThan(1.95);
    }
  });
});
