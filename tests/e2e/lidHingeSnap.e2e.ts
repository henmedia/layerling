import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { hingeKnuckleRadius, lidErrorMessage, lidForSolid, lidPanelAsk, normalizeLidOptions, LID_DEFAULTS } from "@/lib/lidTool";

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
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

/** A box 60 wide (x), 30 high (y, the scene's up) and 40 deep (z), with 2 mm walls and floor, open at the top; its back is -z. */
function openBox(kernel: Kernel, created: Solid[]) {
  const outer = kernel.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]);
  const inner = kernel.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

/** The lid turned back over and set on the body as it closes it, flush with the body's sides and front. */
function closing(body: Body, lid: Body, thickness: number, created: Solid[]) {
  const turned = lid.rotate([180, 0, 0]);
  const bodyBox = body.boundingBox();
  const box = turned.boundingBox();
  const placed = turned.translate([bodyBox.min[0] - box.min[0], bodyBox.max[1] + thickness - box.max[1], bodyBox.max[2] - box.max[2]]);
  created.push(turned, placed);
  return placed;
}

/** The lid swung open by `degrees` about the hinge's axis (along x, at height `y` and depth `z`): its front rising. */
function swung(lid: Body, y: number, z: number, degrees: number, created: Solid[]) {
  const there = lid.translate([0, -y, -z]);
  const turned = there.rotate([-degrees, 0, 0]);
  const back = turned.translate([0, y, z]);
  created.push(there, turned, back);
  return back;
}

const PIN = 3;
const SNAP = { type: "plug", thickness: 2, gap: 0.2, depth: 4, wall: 1.6, hinge: true, hingePin: PIN, hingeGap: 0.3, hingeSnap: true };
const RADIUS = hingeKnuckleRadius({ hingePin: PIN });
/** The axis, flush with the lid's top and the gap behind the back wall at z = -20. */
const AXIS_Y = 30 + 2 - RADIUS;
const AXIS_Z = -(20 + RADIUS + 0.3);

describe("a snap-in hinge on a lid (Discussion #1969, real Manifold kernel)", () => {
  it("is off unless asked for, and the panel asks for it only with the hinge outside, without a pin printed apart", () => {
    expect(normalizeLidOptions().hingeSnap).toBe(false);
    expect(normalizeLidOptions({ hingeSnap: "true" }).hingeSnap).toBe(true);
    const outside = lidPanelAsk(normalizeLidOptions({ ...SNAP, hingePrintPin: true }, LID_DEFAULTS));
    expect(outside).toMatchObject({ hingeSnap: true, hingePrintPin: false });
    const flush = lidPanelAsk(normalizeLidOptions({ ...SNAP, hingeStyle: "flush", hingePrintPin: true }, LID_DEFAULTS));
    expect(flush).toMatchObject({ hingeSnap: false, hingePrintPin: true });
  });

  it("is refused with a flush hinge or a pivot lid", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      for (const hingeStyle of ["flush", "pivot"]) {
        const result = lidForSolid(kernel, body, normalizeLidOptions({ ...SNAP, hingeStyle }));
        expect("error" in result && result.error).toEqual({ code: "hingeSnapOutside" });
      }
      expect(lidErrorMessage({ code: "hingeSnapOutside" })).toBe("A snap-in hinge goes only with the hinge outside.");
    } finally {
      dispose(created);
    }
  });

  it("prints the pin on the box's knuckles, swings open freely and holds the closed lid down", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openBox(kernel, created);
      const result = lidForSolid(kernel, body, normalizeLidOptions({ ...SNAP, hingePrintPin: true }));
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const { knuckles, pin, count } = result.hinge!;
      created.push(result.lid, knuckles);
      expect(count).toBe(5);
      // No pin apart: it is the body's, one piece with the box.
      expect(pin).toBeNull();
      expect(knuckles.status()).toBe("NoError");
      expect(result.lid.status()).toBe("NoError");
      const whole = body.add(knuckles);
      created.push(whole);
      expect(whole.decompose().length).toBe(1);
      // The pin runs whole from the first knuckle to the last, through the lid's knuckles too.
      const core = kernel.Manifold.cylinder(40, PIN / 2 - 0.05, PIN / 2 - 0.05, 48).rotate([0, 90, 0]).translate([-20, AXIS_Y, AXIS_Z]);
      const inPin = whole.intersect(core);
      created.push(core, inPin);
      expect(inPin.volume()).toBeCloseTo(core.volume(), 1);

      // Closed, the lid lies on the rim with its play round the pin, and it swings open without touching the box.
      const closed = closing(body, result.lid, 2, created);
      const overlap = closed.intersect(whole);
      created.push(overlap);
      expect(overlap.volume()).toBeLessThan(0.01);
      for (const degrees of [10, 45, 90, 135, 170]) {
        const open = swung(closed, AXIS_Y, AXIS_Z, degrees, created);
        const hit = open.intersect(whole);
        created.push(hit);
        expect(hit.volume(), `open ${degrees} degrees`).toBeLessThan(0.01);
      }

      // Each of the lid's knuckles is a clip whose slot points to the back as the lid is closed, narrower than the pin.
      const solidAt = (solid: Body, x: number, y: number, z: number) => {
        const probe = kernel.Manifold.cube([0.1, 0.1, 0.1], true).translate([x, y, z]);
        const hit = solid.intersect(probe);
        created.push(probe, hit);
        return hit.volume() > 0.0005;
      };
      // The middle of the second knuckle, the lid's, along the 60 mm back.
      const lidX = -11.9;
      const behind = AXIS_Z - 2;
      expect(solidAt(closed, lidX, AXIS_Y, behind)).toBe(false);
      expect(solidAt(closed, lidX, AXIS_Y + PIN / 2 - 0.25, behind)).toBe(false);
      expect(solidAt(closed, lidX, AXIS_Y + PIN / 2 - 0.05, behind)).toBe(true);
      expect(solidAt(closed, lidX, AXIS_Y - PIN / 2 + 0.05, behind)).toBe(true);
      // Below the pin, past the teardrop's point, the clip is closed, so the closed lid cannot be lifted off.
      expect(solidAt(closed, lidX, AXIS_Y - RADIUS + 0.4, AXIS_Z)).toBe(true);
      const lifted = closed.translate([0, 1.5, 0]);
      const caught = lifted.intersect(whole);
      created.push(lifted, caught);
      expect(caught.volume()).toBeGreaterThan(1);

      // Standing upright the slot points down: lowered onto the pin from above, the lid meets nothing of the box but the
      // pin, and of the pin only the thin sides that the clip's grip takes (a few percent of the pin within the lid's two
      // knuckles, about 24 mm of it): a lid with a closed hole would meet the pin's whole top.
      const upright = swung(closed, AXIS_Y, AXIS_Z, 90, created);
      const pinZone = kernel.Manifold.cylinder(60, PIN / 2 + 0.01, PIN / 2 + 0.01, 48).rotate([0, 90, 0]).translate([-30, AXIS_Y, AXIS_Z]);
      const rest = whole.subtract(pinZone);
      created.push(pinZone, rest);
      const pinInLid = Math.PI * (PIN / 2) ** 2 * 24;
      for (const height of [0.5, 1, 2, 4, 6]) {
        const above = upright.translate([0, height, 0]);
        const metRest = above.intersect(rest);
        const metPin = above.intersect(pinZone);
        created.push(above, metRest, metPin);
        expect(metRest.volume(), `${height} mm above, the box`).toBeLessThan(0.01);
        expect(metPin.volume(), `${height} mm above, the pin`).toBeLessThan(0.05 * pinInLid);
      }
    } finally {
      dispose(created);
    }
  });
});
