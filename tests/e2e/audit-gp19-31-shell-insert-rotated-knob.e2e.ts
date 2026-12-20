import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { SHELL_INSERT_KNOB_SIZE, SHELL_INSERT_PLAY, shellInsertForSolids, shellInsertKnobReach } from "@/lib/shellInsert";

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

function openBox(kernel: Kernel, roofed: boolean, yawDeg: number): Body {
  const outer = kernel.Manifold.cube([WIDTH, HEIGHT, DEPTH], true).translate([0, HEIGHT / 2, 0]);
  const inner = kernel.Manifold.cube([WIDTH - 2 * WALL, roofed ? HEIGHT - 2 * WALL : HEIGHT, DEPTH - 2 * WALL], true)
    .translate([0, roofed ? HEIGHT / 2 : HEIGHT / 2 + WALL, 0]);
  const gap = kernel.Manifold.cube([WIDTH - 2 * WALL, roofed ? HEIGHT - 2 * WALL : HEIGHT, 3 * WALL], true)
    .translate([0, roofed ? HEIGHT / 2 : HEIGHT / 2 + WALL, DEPTH / 2 - WALL]);
  const raw = outer.subtract(inner).subtract(gap);
  outer.delete();
  inner.delete();
  gap.delete();
  if (yawDeg === 0) return raw;
  const turned = raw.rotate([0, yawDeg, 0]);
  raw.delete();
  return turned;
}

describe("audit gp19-31: shellInsert rotated open-sided drawers and knobs", () => {
  it("detects the open side and places knob/bar perpendicular to the open face when the box is rotated", async () => {
    const kernel = await runtime();
    const reach = shellInsertKnobReach(SHELL_INSERT_KNOB_SIZE);
    for (const roofed of [false, true]) {
      for (const yaw of [15, 30, 45, 60, 135]) {
        const body = openBox(kernel, roofed, yaw);
        for (const knob of ["knob", "bar"] as const) {
          const result = shellInsertForSolids(kernel, body, body, { plain: true, knob });
          expect("error" in result ? result.error : null, `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeNull();
          if ("error" in result) continue;
          const tray = result.insert as Body;
          expect(tray.status()).toBe("NoError");
          expect(tray.decompose().length).toBe(1);
          // Unrotate back to box frame to verify exact fit and knob reach on the +z front face.
          const unrotated = tray.rotate([0, -yaw, 0]);
          const unrotBox = openBox(kernel, roofed, 0);
          const overlap = unrotated.intersect(unrotBox);
          expect(overlap.volume(), `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeLessThan(0.05);
          const bb = unrotated.boundingBox();
          expect(bb.max[2], `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeCloseTo(DEPTH / 2 - SHELL_INSERT_PLAY + reach, 1);
          expect(bb.min[2], `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeCloseTo(-DEPTH / 2 + WALL + SHELL_INSERT_PLAY, 1);
          expect(bb.min[0], `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeCloseTo(-WIDTH / 2 + WALL + SHELL_INSERT_PLAY, 1);
          expect(bb.max[0], `roofed=${roofed} yaw=${yaw} knob=${knob}`).toBeCloseTo(WIDTH / 2 - WALL - SHELL_INSERT_PLAY, 1);
          overlap.delete();
          unrotBox.delete();
          unrotated.delete();
          tray.delete();
        }
        body.delete();
      }
    }
  });
});
