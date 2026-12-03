import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, SLIDE_MAX_SLOPE } from "@/lib/lidTool";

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

/**
 * A box 60 wide (x), 40 high (y, the scene's up) and 40 deep (z), with 2 mm walls and floor, open at the top, its top
 * then cut off by a plane that falls `fall` per mm towards the front (+z): from 32 + 20 times it at the back to 32 less
 * that at the front, as Slope Along and Hollow make it (Discussion #2089).
 */
function slopedBox(kernel: Kernel, created: Solid[], fall: number) {
  const outer = kernel.Manifold.cube([60, 40, 40], true).translate([0, 20, 0]);
  const inner = kernel.Manifold.cube([56, 40, 36], true).translate([0, 22, 0]);
  const box = outer.subtract(inner);
  // trimByPlane keeps what lies on the side the normal points to: below the plane y + fall z = 32.
  const length = Math.hypot(1, fall);
  const body = box.trimByPlane([0, -1 / length, -fall / length], -32 / length);
  created.push(outer, inner, box, body);
  return body;
}

function shared(a: Body, b: Body, created: Solid[]) {
  const common = a.intersect(b);
  created.push(common);
  return common.volume();
}

function moved(solid: Body, offset: [number, number, number], created: Solid[]) {
  const result = solid.translate(offset);
  created.push(result);
  return result;
}

/**
 * The lid as it lies to print (turned over on its top, the top level) put back on the slope as it closes: turned back
 * over, tilted down to the front by the slope, its end flush with the front wall's outside and its top in the rim's plane.
 */
function closing(lid: Body, fall: number, created: Solid[]) {
  const turned = lid.rotate([180, 0, 0]);
  const tilted = turned.rotate([(Math.atan(fall) * 180) / Math.PI, 0, 0]);
  const box = tilted.boundingBox();
  const mesh = tilted.getMesh();
  let top = -Infinity;
  for (let vertex = 0; vertex < mesh.vertProperties.length / mesh.numProp; vertex += 1) {
    const offset = vertex * mesh.numProp;
    top = Math.max(top, mesh.vertProperties[offset + 1] + fall * mesh.vertProperties[offset + 2]);
  }
  const along = 20 - box.max[2];
  const placed = tilted.translate([-(box.min[0] + box.max[0]) / 2, 32 - top - fall * along, along]);
  created.push(turned, tilted, placed);
  return placed;
}

const SLIDE = { type: "slide", thickness: 2, gap: 0.2 };

describe("a slide-in lid on a rim that slopes: grooves down the slope (real Manifold kernel, Discussion #2089)", () => {
  it("follows the slope: the lid closes the box in the rim's plane and slides out down the slope through the front, nowhere else", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      for (const fall of [0.2, 0.4]) {
        const body = slopedBox(kernel, created, fall);
        const result = lidForSolid(kernel, body, normalizeLidOptions(SLIDE));
        if ("error" in result) throw new Error(JSON.stringify(result.error));
        created.push(result.lid, result.slide!.cuts);
        expect(result.slide!.slope, `fall ${fall}`).toBeCloseTo((Math.atan(fall) * 180) / Math.PI, 1);
        expect(result.lid.status()).toBe("NoError");
        expect(result.lid.decompose().length).toBe(1);
        const cut = body.subtract(result.slide!.cuts);
        created.push(cut);
        expect(cut.decompose().length).toBe(1);
        const closed = closing(result.lid, fall, created);
        // Closed: nothing of it in the body; the gap, measured square to the slope, a little smaller than set.
        expect(shared(closed, cut, created), `fall ${fall}`).toBeLessThan(1e-4);
        expect(closed.minGap(cut, 1), `fall ${fall}`).toBeGreaterThan(0.2 * Math.cos(Math.atan(fall)) - 0.01);
        expect(closed.minGap(cut, 1), `fall ${fall}`).toBeLessThan(0.2 + 1e-3);
        // Down the slope, out through the front, it slides free all the way.
        const length = Math.hypot(1, fall);
        for (const out of [0.3, 1, 5, 15, 30, 45]) {
          expect(shared(moved(closed, [0, (-fall * out) / length, out / length], created), cut, created), `fall ${fall}, ${out} mm out`).toBeLessThan(1e-4);
        }
        // Lifted off the slope, pushed in, or to a side, it runs into the body.
        const step = 0.4;
        expect(shared(moved(closed, [0, step * Math.SQRT2, 0], created), cut, created), "lifted").toBeGreaterThan(0.01);
        expect(shared(moved(closed, [0, (fall * step) / length, -step / length], created), cut, created), "pushed in").toBeGreaterThan(0.01);
        expect(shared(moved(closed, [step, 0, 0], created), cut, created), "to the right").toBeGreaterThan(0.01);
        expect(shared(moved(closed, [-step, 0, 0], created), cut, created), "to the left").toBeGreaterThan(0.01);
        // Halfway out, lifted, the grooves still hold it.
        expect(shared(moved(closed, [0, (-fall * 20) / length + step * Math.SQRT2, 20 / length], created), cut, created), "halfway out, lifted").toBeGreaterThan(0.01);
      }
    } finally {
      dispose(created);
    }
  });

  it("lays the lid on its top to print, the top level on the plate", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = slopedBox(kernel, created, 0.4);
      const result = lidForSolid(kernel, body, normalizeLidOptions(SLIDE));
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      created.push(result.lid, result.slide!.cuts);
      // The scene's y is up: the lid's lowest slice is its whole plate, the gap narrower than the opening across, and
      // along the slope its length there.
      const box = result.lid.boundingBox();
      const upright = result.lid.rotate([90, 0, 0]);
      const slab = upright.slice(box.min[1] + 0.01);
      created.push(upright, slab);
      expect(slab.area()).toBeGreaterThan(0.95 * (56 - 0.4) * (38 - 0.2) * Math.hypot(1, 0.4));
      // On the plate beside the body, which stands on it.
      expect(box.min[1]).toBeCloseTo(body.boundingBox().min[1], 6);
      // As thick as the plate square to the slope: the 2 mm it has upright times the slope's cosine.
      expect(box.max[1] - box.min[1]).toBeCloseTo(2 / Math.hypot(1, 0.4), 2);
    } finally {
      dispose(created);
    }
  });

  it("refuses a slope steeper than it follows, and still asks other lids for a level rim", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const steep = slopedBox(kernel, created, 0.7);
      expect(lidForSolid(kernel, steep, normalizeLidOptions(SLIDE))).toEqual({ error: { code: "slideSlopeSteep", most: SLIDE_MAX_SLOPE } });
      const gentle = slopedBox(kernel, created, 0.4);
      for (const type of ["plug", "cap"] as const) {
        expect(lidForSolid(kernel, gentle, normalizeLidOptions({ type }))).toEqual({ error: { code: "rimNotLevel" } });
      }
    } finally {
      dispose(created);
    }
  });
});
