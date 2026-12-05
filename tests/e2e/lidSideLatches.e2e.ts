import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { LID_LATCH_STYLES, lidForSolid, lidLatchMargin, lidLatchPlaces, lidLatchSides, lidPanelAsk, normalizeLidOptions } from "@/lib/lidTool";

type Solid = { delete?: () => void };

function dispose(values: Solid[]) {
  Array.from(new Set(values)).forEach((value) => value?.delete?.());
}

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;

/** A box `width` wide (x), `height` high (y, the scene's up) and `depth` deep (z), with 2 mm walls and floor, open at the top. */
function openBox(kernel: Kernel, created: Solid[], width: number, depth: number, height: number) {
  const outer = kernel.Manifold.cube([width, height, depth], true).translate([0, height / 2, 0]);
  const inner = kernel.Manifold.cube([width - 4, height, depth - 4], true).translate([0, height / 2 + 2, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

const PLUG = { type: "plug", thickness: 2, gap: 0.2, depth: 4, wall: 1.6 };

describe("latches on the left and right sides of the box too (Discussion #2401)", () => {
  it("are off unless asked for, keep their count within limits and give way to a hinge", () => {
    expect(normalizeLidOptions().latchSides).toBe(0);
    expect(normalizeLidOptions({ latchSides: 9 }).latchSides).toBe(4);
    expect(normalizeLidOptions({ latchSides: -2 }).latchSides).toBe(0);
    expect(normalizeLidOptions({ latchSides: "2" }).latchSides).toBe(2);
    expect(lidPanelAsk(normalizeLidOptions({ ...PLUG, latches: 1, latchSides: 2, hinge: true })).latchSides).toBe(0);
    expect(lidPanelAsk(normalizeLidOptions({ ...PLUG, latches: 1, latchSides: 2 })).latchSides).toBe(2);
  });

  it("go on the front, the back and both sides, each with its own count, but not beside a hinge", () => {
    const options = normalizeLidOptions({ latches: 1, latchBack: true, latchSides: 3 });
    expect(lidLatchSides(options, 0)).toEqual([{ turn: 0, count: 1 }, { turn: 180, count: 1 }, { turn: 90, count: 3 }, { turn: 270, count: 3 }]);
    expect(lidLatchSides({ ...options, latchBack: false }, 0)).toEqual([{ turn: 0, count: 1 }, { turn: 90, count: 3 }, { turn: 270, count: 3 }]);
    expect(lidLatchSides({ ...options, hinge: true }, 30)).toEqual([{ turn: 30, count: 1 }]);
    expect(lidLatchSides({ ...options, latches: 0 }, 0)).toEqual([{ turn: 0, count: 0 }]);
  });

  it("keep away from the corners only when latches meet round one", () => {
    expect(lidLatchMargin([{ turn: 0 }], 20)).toBe(0);
    expect(lidLatchMargin([{ turn: 0 }, { turn: 180 }], 20)).toBe(0);
    expect(lidLatchMargin([{ turn: 0 }, { turn: 90 }, { turn: 270 }], 20)).toBe(10);
    expect(lidLatchMargin([{ turn: 30 }, { turn: 210 }, { turn: 120 }, { turn: 300 }], 20)).toBe(10);
    const square: [number, number][] = [[-30, -20], [30, -20], [30, 20], [-30, 20]];
    // Without a margin as before; with one, spread over the stretch shortened by it at both ends.
    expect(lidLatchPlaces([square], 2, 10)?.places).toEqual([-15, 15]);
    expect(lidLatchPlaces([square], 2, 10, 10)?.places).toEqual([-10, 10]);
    expect(lidLatchPlaces([square], 1, 10, 30)).toBeNull();
  });

  it("are made in every kind, on all four sides, and refused when a side is too short", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created, 220, 170, 45);
      for (const latchStyle of LID_LATCH_STYLES) {
        const type = latchStyle === "clip" ? "plug" : "flat";
        const front = lidForSolid(kernel, body, normalizeLidOptions({ ...PLUG, type, latches: 1, latchStyle }));
        const all = lidForSolid(kernel, body, normalizeLidOptions({ ...PLUG, type, latches: 1, latchBack: true, latchSides: 2, latchStyle }));
        if ("error" in front) throw new Error(`${latchStyle}: ${JSON.stringify(front.error)}`);
        if ("error" in all) throw new Error(`${latchStyle}: ${JSON.stringify(all.error)}`);
        created.push(front.lid, front.latch!.body, all.lid, all.latch!.body);
        if (front.latch!.clips) created.push(front.latch!.clips);
        if (all.latch!.clips) created.push(all.latch!.clips);
        expect(all.latch!.count, latchStyle).toBe(1 + 1 + 2 * 2);
        // The front-only latch stays within the box's width; with side latches the body's parts stand out left and right.
        const frontBox = front.latch!.body.boundingBox();
        const allBox = all.latch!.body.boundingBox();
        expect(frontBox.min[0], latchStyle).toBeGreaterThan(-110);
        expect(frontBox.max[0], latchStyle).toBeLessThan(110);
        expect(allBox.min[0], latchStyle).toBeLessThan(-110.5);
        expect(allBox.max[0], latchStyle).toBeGreaterThan(110.5);
        expect(allBox.min[2], latchStyle).toBeLessThan(-85.5);
        expect(allBox.max[2], latchStyle).toBeGreaterThan(85.5);
        // The body's latch parts stay one valid solid.
        expect(all.latch!.body.status(), latchStyle).toBe("NoError");
      }
      const short = lidForSolid(kernel, openBox(kernel, created, 140, 40, 45), normalizeLidOptions({ ...PLUG, latches: 1, latchSides: 3 }));
      if (!("error" in short)) created.push(short.lid);
      expect("error" in short && short.error).toEqual({ code: "latchSideShort" });
    } finally {
      dispose(created);
    }
  }, 120_000);
});
