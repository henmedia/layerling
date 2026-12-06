import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MIN_SHELL_INSERT_KNOB_SIZE, SHELL_INSERT_KNOB_SIZE, SHELL_INSERT_LID_ROOM, SHELL_INSERT_PLAY, SHELL_INSERT_ROOF_ROOM, SHELL_INSERT_WALL, shellInsertForSolids, shellInsertKnobReach, shellInsertKnobSize, type ShellInsertKnobKind, type ShellInsertSide } from "@/lib/shellInsert";

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const WIDTH = 100;
const HEIGHT = 35;
const DEPTH = 70;
const WALL = 2;

/**
 * A box as Hollow leaves it: 100 wide (x), 35 high (y, up), 70 deep (z), 2 mm of wall and floor, open at the top and,
 * with `open`, at that side as well, where its wall is left out from the floor up.
 */
function box(kernel: Kernel, open?: ShellInsertSide, height = HEIGHT): Body {
  const outer = kernel.Manifold.cube([WIDTH, height, DEPTH], true).translate([0, height / 2, 0]);
  const inner = kernel.Manifold.cube([WIDTH - 2 * WALL, height, DEPTH - 2 * WALL], true).translate([0, height / 2 + WALL, 0]);
  const gap = open === "front" || open === "back"
    ? kernel.Manifold.cube([WIDTH - 2 * WALL, height, 3 * WALL], true).translate([0, height / 2 + WALL, (open === "front" ? 1 : -1) * (DEPTH / 2 - WALL)])
    : open ? kernel.Manifold.cube([3 * WALL, height, DEPTH - 2 * WALL], true).translate([(open === "right" ? 1 : -1) * (WIDTH / 2 - WALL), height / 2 + WALL, 0]) : null;
  return gap ? outer.subtract(inner).subtract(gap) : outer.subtract(inner);
}

const trayOf = (kernel: Kernel, body: Body, options: { knob?: ShellInsertKnobKind; knobSize?: number; height?: number; play?: number } = {}) => {
  const result = shellInsertForSolids(kernel, body, body, { plain: true, ...options });
  if ("error" in result) throw new Error(result.error);
  return { ...result, insert: result.insert as Body };
};

/** How wide (x) and how high (y) the body is where a plane across z cuts it, and where its middle lies. */
function across(body: Body, z: number) {
  const cut = body.slice(z);
  const bounds = cut.bounds();
  return { width: bounds.max[0] - bounds.min[0], height: bounds.max[1] - bounds.min[1], x: (bounds.min[0] + bounds.max[0]) / 2, y: (bounds.min[1] + bounds.max[1]) / 2, area: cut.area() };
}

describe("a loose tray as a drawer with a knob (Discussion #2221, real Manifold kernel)", () => {
  it("closes the open side of a box open at the front as well as the top with its own wall", async () => {
    const kernel = await runtime();
    const made = trayOf(kernel, box(kernel, "front"));
    expect(made.side).toBe("front");
    expect(made.knob).toBe(0);
    expect(made.insert.decompose().length).toBe(1);
    expect(made.insert.status()).toBe("NoError");
    const bounds = made.insert.boundingBox();
    // The play from the three walls, and at the open front the play behind the box's own face.
    expect(bounds.min[0]).toBeCloseTo(-WIDTH / 2 + WALL + SHELL_INSERT_PLAY, 2);
    expect(bounds.max[0]).toBeCloseTo(WIDTH / 2 - WALL - SHELL_INSERT_PLAY, 2);
    expect(bounds.min[2]).toBeCloseTo(-DEPTH / 2 + WALL + SHELL_INSERT_PLAY, 2);
    expect(bounds.max[2]).toBeCloseTo(DEPTH / 2 - SHELL_INSERT_PLAY, 2);
    expect(bounds.min[1]).toBeCloseTo(WALL, 1);
    expect(bounds.max[1]).toBeCloseTo(HEIGHT - SHELL_INSERT_LID_ROOM, 1);
    // A wall of its own in the open front: just behind its face the tray is as wide as it is anywhere, a wall thick.
    const front = across(made.insert, DEPTH / 2 - SHELL_INSERT_PLAY - SHELL_INSERT_WALL / 2);
    expect(front.width).toBeCloseTo(WIDTH - 2 * WALL - 2 * SHELL_INSERT_PLAY, 1);
    // (Its upright corners are rounded, which takes a little off the full rectangle.)
    const full = front.width * (HEIGHT - SHELL_INSERT_LID_ROOM - WALL);
    expect(front.area).toBeGreaterThan(full - 5);
    expect(front.area).toBeLessThanOrEqual(full + 0.01);
    // It stays clear of the box, and a box closed all round has its tray as before, pulled out nowhere.
    expect(made.insert.intersect(box(kernel, "front")).volume()).toBeLessThan(0.01);
    const closed = trayOf(kernel, box(kernel));
    expect(closed.side).toBeNull();
    expect(closed.insert.boundingBox().max[2]).toBeCloseTo(DEPTH / 2 - WALL - SHELL_INSERT_PLAY, 2);
  });

  it("carries a round knob in the middle of that wall: a narrow neck that widens at 45 degrees to the size set", async () => {
    const kernel = await runtime();
    const made = trayOf(kernel, box(kernel, "front"), { knob: "knob" });
    expect(made.knob).toBe(SHELL_INSERT_KNOB_SIZE);
    expect(made.insert.decompose().length).toBe(1);
    expect(made.insert.status()).toBe("NoError");
    const face = DEPTH / 2 - SHELL_INSERT_PLAY;
    const reach = shellInsertKnobReach(SHELL_INSERT_KNOB_SIZE);
    expect(reach).toBeGreaterThan(5);
    expect(made.insert.boundingBox().max[2]).toBeCloseTo(face + reach, 2);
    // The rest of the tray is as it is without a knob.
    const plain = trayOf(kernel, box(kernel, "front"));
    expect(made.insert.boundingBox().min).toEqual(plain.insert.boundingBox().min);
    expect(made.insert.volume()).toBeGreaterThan(plain.insert.volume() + 300);
    // In the middle of the wall, across and up; its full size at the front, and a fifth of it from the middle at the wall.
    const tall = HEIGHT - SHELL_INSERT_LID_ROOM - WALL;
    const rim = across(made.insert, face + reach - 1);
    expect(rim.x).toBeCloseTo(0, 2);
    expect(rim.y).toBeCloseTo(WALL + tall / 2, 1);
    expect(rim.width).toBeCloseTo(SHELL_INSERT_KNOB_SIZE, 1);
    expect(rim.height).toBeCloseTo(SHELL_INSERT_KNOB_SIZE, 1);
    const neck = across(made.insert, face + 0.05);
    expect(neck.width).toBeCloseTo(2 * 0.2 * SHELL_INSERT_KNOB_SIZE + 0.1, 1);
    // No steeper than 45 degrees anywhere: a millimetre further out the knob is no more than a millimetre larger each way.
    for (let out = 0.25; out + 1 < reach; out += 0.5) {
      const near = across(made.insert, face + out);
      const far = across(made.insert, face + out + 1);
      expect(far.height - near.height).toBeLessThanOrEqual(2 + 0.05);
    }
    // The size is taken as set, within its limits.
    expect(trayOf(kernel, box(kernel, "front"), { knob: "knob", knobSize: 10 }).knob).toBe(10);
    expect(trayOf(kernel, box(kernel, "front"), { knob: "knob", knobSize: 2 }).knob).toBe(MIN_SHELL_INSERT_KNOB_SIZE);
  });

  it("carries a grip bar instead, wider than it is high, and no wider than the wall leaves room for", async () => {
    const kernel = await runtime();
    const made = trayOf(kernel, box(kernel, "front"), { knob: "bar", knobSize: 12 });
    expect(made.insert.decompose().length).toBe(1);
    expect(made.insert.status()).toBe("NoError");
    const face = DEPTH / 2 - SHELL_INSERT_PLAY;
    const reach = shellInsertKnobReach(12);
    expect(made.insert.boundingBox().max[2]).toBeCloseTo(face + reach, 2);
    const rim = across(made.insert, face + reach - 1);
    expect(rim.width).toBeCloseTo(30, 1);
    expect(rim.height).toBeCloseTo(12, 1);
    expect(rim.x).toBeCloseTo(0, 2);
    // Narrow at the wall, up and down, and as wide as at its front.
    const neck = across(made.insert, face + 0.05);
    expect(neck.height).toBeCloseTo(2 * 2.5 + 0.1, 1);
    expect(neck.width).toBeCloseTo(30, 1);
    // A large bar on the shorter side: the corners of the tray stay free of it, 2 mm beside its wall at each end.
    const wide = trayOf(kernel, box(kernel, "right"), { knob: "bar", knobSize: 40 });
    // (The wall is 28.5 mm high, found to a fiftieth of a millimetre, and the size is cut to a tenth.)
    expect(wide.knob).toBeGreaterThan(27.3);
    expect(wide.knob).toBeLessThanOrEqual(27.5);
    const grip = (wide.insert.trimByPlane([1, 0, 0], WIDTH / 2 - SHELL_INSERT_PLAY + shellInsertKnobReach(wide.knob) - 1) as Body).boundingBox();
    expect(grip.max[2] - grip.min[2]).toBeCloseTo(DEPTH - 2 * WALL - 2 * SHELL_INSERT_PLAY - 2 * (SHELL_INSERT_WALL + 2), 1);
    expect((grip.max[2] + grip.min[2]) / 2).toBeCloseTo(0, 2);
  });

  it("stands at whichever side the box is open at", async () => {
    const kernel = await runtime();
    const reach = shellInsertKnobReach(SHELL_INSERT_KNOB_SIZE);
    const sides: { side: ShellInsertSide; axis: 0 | 2; sign: 1 | -1; half: number }[] = [
      { side: "back", axis: 2, sign: -1, half: DEPTH / 2 },
      { side: "right", axis: 0, sign: 1, half: WIDTH / 2 },
      { side: "left", axis: 0, sign: -1, half: WIDTH / 2 },
    ];
    for (const { side, axis, sign, half } of sides) {
      const made = trayOf(kernel, box(kernel, side), { knob: "knob" });
      expect(made.side).toBe(side);
      expect(made.insert.decompose().length).toBe(1);
      const bounds = made.insert.boundingBox();
      const outer = sign > 0 ? bounds.max[axis] : -bounds.min[axis];
      const inner = sign > 0 ? -bounds.min[axis] : bounds.max[axis];
      expect(outer).toBeCloseTo(half - SHELL_INSERT_PLAY + reach, 2);
      expect(inner).toBeCloseTo(half - WALL - SHELL_INSERT_PLAY, 2);
    }
  });

  it("says why there is no knob: the box is closed all round, or the tray is too low", async () => {
    const kernel = await runtime();
    const closed = box(kernel);
    expect(shellInsertForSolids(kernel, closed, closed, { plain: true, knob: "knob" })).toEqual({ error: "knobClosed" });
    const open = box(kernel, "front");
    expect(shellInsertForSolids(kernel, open, open, { plain: true, knob: "knob", height: 6 })).toEqual({ error: "knobNoRoom" });
    // A knob larger than the wall is high is made as large as the wall takes, half a millimetre kept free above and below.
    const low = trayOf(kernel, open, { knob: "knob", knobSize: 30, height: 14 });
    expect(low.knob).toBe(13);
    expect(low.insert.boundingBox().min[1]).toBeCloseTo(WALL, 1);
    expect(low.insert.boundingBox().max[1]).toBeCloseTo(WALL + 14, 1);
    expect(shellInsertKnobSize(undefined, 100)).toBe(SHELL_INSERT_KNOB_SIZE);
    expect(shellInsertKnobSize(500, 100)).toBe(40);
    expect(shellInsertKnobSize(16, 8.9)).toBe(0);
    expect(shellInsertKnobSize(16, 9)).toBe(8);
  });
});

/**
 * A box as Hollow leaves it with the top closed and only the side `open` open (Discussion #2256): its walls, floor and
 * top 2 mm thick, the open side's wall left out from the floor up to the top's underside.
 */
function roofedBox(kernel: Kernel, open: ShellInsertSide, height = HEIGHT): Body {
  const outer = kernel.Manifold.cube([WIDTH, height, DEPTH], true).translate([0, height / 2, 0]);
  const inner = kernel.Manifold.cube([WIDTH - 2 * WALL, height - 2 * WALL, DEPTH - 2 * WALL], true).translate([0, height / 2, 0]);
  const gap = open === "front" || open === "back"
    ? kernel.Manifold.cube([WIDTH - 2 * WALL, height - 2 * WALL, 3 * WALL], true).translate([0, height / 2, (open === "front" ? 1 : -1) * (DEPTH / 2 - WALL)])
    : kernel.Manifold.cube([3 * WALL, height - 2 * WALL, DEPTH - 2 * WALL], true).translate([(open === "right" ? 1 : -1) * (WIDTH / 2 - WALL), height / 2, 0]);
  return outer.subtract(inner).subtract(gap);
}

describe("a loose tray in a box closed at the top and open at one side only (Discussion #2256, real Manifold kernel)", () => {
  it("slides in at the open front under the top, which it stays a millimetre below", async () => {
    const kernel = await runtime();
    const body = roofedBox(kernel, "front");
    const made = trayOf(kernel, body);
    expect(made.roofed).toBe(true);
    expect(made.side).toBe("front");
    expect(made.insert.decompose().length).toBe(1);
    expect(made.insert.status()).toBe("NoError");
    const bounds = made.insert.boundingBox();
    // The play from the three walls, and at the open front the play behind the box's own face, as in a drawer open at the top.
    expect(bounds.min[0]).toBeCloseTo(-WIDTH / 2 + WALL + SHELL_INSERT_PLAY, 2);
    expect(bounds.max[0]).toBeCloseTo(WIDTH / 2 - WALL - SHELL_INSERT_PLAY, 2);
    expect(bounds.min[2]).toBeCloseTo(-DEPTH / 2 + WALL + SHELL_INSERT_PLAY, 2);
    expect(bounds.max[2]).toBeCloseTo(DEPTH / 2 - SHELL_INSERT_PLAY, 2);
    // On the floor, and up to just under the top rather than where a lid's lip would begin.
    expect(bounds.min[1]).toBeCloseTo(WALL, 1);
    expect(bounds.max[1]).toBeCloseTo(HEIGHT - WALL - SHELL_INSERT_ROOF_ROOM, 1);
    expect(made.height).toBeCloseTo(HEIGHT - 2 * WALL - SHELL_INSERT_ROOF_ROOM, 1);
    // A wall of its own in the open front, and nothing of it in the box.
    const front = across(made.insert, DEPTH / 2 - SHELL_INSERT_PLAY - SHELL_INSERT_WALL / 2);
    expect(front.width).toBeCloseTo(WIDTH - 2 * WALL - 2 * SHELL_INSERT_PLAY, 1);
    expect(made.insert.intersect(body).volume()).toBeLessThan(0.01);
    // Pulled out at the front all the way, it meets nothing of the box on its way.
    const swept = made.insert.translate([0, 0, DEPTH]).hull().add(made.insert.hull()).hull();
    expect(swept.intersect(body).volume()).toBeLessThan(0.01);
  });

  it("takes a height, a knob or a grip bar, and stands at whichever side the box is open at", async () => {
    const kernel = await runtime();
    const low = trayOf(kernel, roofedBox(kernel, "front"), { height: 12 });
    expect(low.insert.boundingBox().max[1]).toBeCloseTo(WALL + 12, 1);
    const knob = trayOf(kernel, roofedBox(kernel, "front"), { knob: "knob" });
    expect(knob.knob).toBe(SHELL_INSERT_KNOB_SIZE);
    expect(knob.insert.boundingBox().max[2]).toBeCloseTo(DEPTH / 2 - SHELL_INSERT_PLAY + shellInsertKnobReach(SHELL_INSERT_KNOB_SIZE), 2);
    expect(knob.insert.decompose().length).toBe(1);
    for (const side of ["back", "left", "right"] as const) {
      const made = trayOf(kernel, roofedBox(kernel, side), { knob: "bar" });
      expect(made.roofed).toBe(true);
      expect(made.side).toBe(side);
    }
  });

  it("finds the way in above a floor thicker than half the box (Discussion #2466)", async () => {
    const kernel = await runtime();
    const floor = 0.6 * HEIGHT;
    const fill = kernel.Manifold.cube([WIDTH - WALL, floor, DEPTH], true).translate([0, floor / 2, 0]);
    const made = trayOf(kernel, roofedBox(kernel, "front").add(fill));
    expect(made.roofed).toBe(true);
    expect(made.insert.boundingBox().min[1]).toBeCloseTo(floor, 1);
    expect(made.insert.boundingBox().max[1]).toBeCloseTo(HEIGHT - WALL - SHELL_INSERT_ROOF_ROOM, 1);
    // A tall box with only a low room left under its top.
    const tall = 100;
    const high = 91;
    const filled = roofedBox(kernel, "front", tall).add(kernel.Manifold.cube([WIDTH - WALL, high, DEPTH], true).translate([0, high / 2, 0]));
    const up = trayOf(kernel, filled);
    expect(up.roofed).toBe(true);
    expect(up.insert.boundingBox().min[1]).toBeCloseTo(high, 1);
  });

  it("is refused in a box closed all round, and a box open at the top keeps its tray as before", async () => {
    const kernel = await runtime();
    const outer = kernel.Manifold.cube([WIDTH, HEIGHT, DEPTH], true).translate([0, HEIGHT / 2, 0]);
    const sealed = outer.subtract(kernel.Manifold.cube([WIDTH - 2 * WALL, HEIGHT - 2 * WALL, DEPTH - 2 * WALL], true).translate([0, HEIGHT / 2, 0]));
    expect(shellInsertForSolids(kernel, sealed, sealed, { plain: true })).toEqual({ error: "notOpen" });
    const open = trayOf(kernel, box(kernel, "front"));
    expect(open.roofed).toBe(false);
    expect(open.insert.boundingBox().max[1]).toBeCloseTo(HEIGHT - SHELL_INSERT_LID_ROOM, 1);
  });
});
