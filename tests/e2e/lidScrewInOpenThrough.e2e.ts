import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidErrorMessage, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";
import { numberLocale, t } from "@/lib/i18n";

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
 * A tube `diameter` across and `height` high (y, the scene's up) with a wall `wall` thick, open at both ends, standing on
 * y = 0 round the y axis, as the editor's Tube is: the body of the threaded tube in Discussion #2519.
 */
function openTube(kernel: Kernel, created: Solid[], diameter = 40, height = 50, wall = 2, sides = 192) {
  const outer = kernel.Manifold.cylinder(height, diameter / 2, diameter / 2, sides);
  const inner = kernel.Manifold.cylinder(height + 2, diameter / 2 - wall, diameter / 2 - wall, sides).translate([0, 0, -1]);
  const ring = outer.subtract(inner);
  const tube = ring.rotate([-90, 0, 0]);
  created.push(outer, inner, ring, tube);
  return tube;
}

/** The lid turned back over and set on the body as it closes it: its plate on the rim (y = top), on the body's axis. */
function closing(body: Body, lid: Body, thickness: number, created: Solid[]) {
  const turned = lid.rotate([180, 0, 0]);
  const bodyBox = body.boundingBox();
  const box = turned.boundingBox();
  const placed = turned.translate([
    (bodyBox.min[0] + bodyBox.max[0]) / 2 - (box.min[0] + box.max[0]) / 2,
    bodyBox.max[1] + thickness - box.max[1],
    (bodyBox.min[2] + bodyBox.max[2]) / 2 - (box.min[2] + box.max[2]) / 2,
  ]);
  created.push(turned, placed);
  return placed;
}

/** How much of the solid lies within `radius` of the y axis, over all heights. */
function nearAxis(kernel: Kernel, solid: Body, radius: number, created: Solid[]) {
  const core = kernel.Manifold.cylinder(400, radius, radius, 96).rotate([-90, 0, 0]).translate([0, -200, 0]);
  const hit = solid.intersect(core);
  created.push(core, hit);
  return hit.volume();
}

const SCREW_IN = { type: "screwIn", thickness: 2, gap: 0.2, wall: 1.6, threadPitch: 3, threadTurns: 2 };

describe("a screw-in lid open through, a threaded ring for tubes (real Manifold kernel, Discussion #2519)", () => {
  it("cuts the plug's hole on through the plate, so the lid is a ring and a tube it closes stays open all the way through", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openTube(kernel, created);
      const plain = lidForSolid(kernel, body, normalizeLidOptions(SCREW_IN));
      const open = lidForSolid(kernel, body, normalizeLidOptions({ ...SCREW_IN, openThrough: true }));
      if ("error" in plain || "error" in open) throw new Error(JSON.stringify([plain, open]));
      created.push(plain.lid, plain.screw!.thread!, open.lid, open.screw!.thread!);
      // The plug and the thread are the same; only the plate has the hole, as wide as the plug's.
      expect(plain.screw!.openThrough).toBeUndefined();
      expect(open.screw!.hollow).toBe(true);
      expect(open.screw!.diameter).toBeCloseTo(plain.screw!.diameter, 9);
      const hole = 2 * (18 * Math.cos(Math.PI / 192) - 0.2 - 0.9 - 1.6);
      expect(open.screw!.openThrough).toBeCloseTo(hole, 6);
      expect(open.lid.status()).toBe("NoError");
      expect(open.lid.decompose().map((piece) => created.push(piece)).length).toBe(1);
      expect(plain.lid.genus()).toBe(0);
      expect(open.lid.genus()).toBe(1);
      // The plate loses a disc as wide as the hole and as thick as the plate, nothing more.
      expect(plain.lid.volume() - open.lid.volume()).toBeCloseTo((Math.PI * hole * hole) / 4 * 2, 0);
      // Closed on the tube with its thread: still nothing of the ring in the tube, and the whole is open on the axis,
      // where the plain lid closes it.
      const withThread = body.add(open.screw!.thread!);
      const ring = closing(body, open.lid, 2, created);
      const lid = closing(body, plain.lid, 2, created);
      const overlap = ring.intersect(withThread);
      created.push(withThread, overlap);
      expect(overlap.volume()).toBeLessThan(1e-6);
      expect(nearAxis(kernel, withThread.add(ring), hole / 2 - 0.05, created)).toBeLessThan(1e-6);
      expect(nearAxis(kernel, withThread.add(lid), hole / 2 - 0.05, created)).toBeGreaterThan(1);
    } finally {
      dispose(created);
    }
  });

  it("joins tubes end to end as the guide says: a copy turned upside down, the ring on its top, screwed into the next one's foot", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      const body = openTube(kernel, created);
      const result = lidForSolid(kernel, body, normalizeLidOptions({ ...SCREW_IN, openThrough: true }));
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      created.push(result.lid, result.screw!.thread!);
      const withThread = body.add(result.screw!.thread!);
      // The copy turned upside down (turned, not mirrored, so the thread keeps its hand): its thread at its foot.
      const upsideDown = withThread.rotate([180, 0, 0]).translate([0, 50, 0]);
      // The ring as it prints, its plate down and its plug up, stood on the copy's top end and grouped with it.
      const ringBox = result.lid.boundingBox();
      const ring = result.lid.translate([-(ringBox.min[0] + ringBox.max[0]) / 2, 50 - ringBox.min[1], -(ringBox.min[2] + ringBox.max[2]) / 2]);
      const piece = upsideDown.add(ring);
      created.push(withThread, upsideDown, ring, piece);
      expect(piece.decompose().map((part) => created.push(part)).length).toBe(1);
      // A second such piece screwed on: its foot 2 mm (the plate) above the first piece's top end, the plug in its thread.
      const next = piece.translate([0, 52, 0]);
      const clash = next.intersect(piece);
      created.push(next, clash);
      expect(clash.volume()).toBeLessThan(1e-6);
      // Turned a quarter turn, the threads would meet: the plug truly sits in the thread.
      const turned = next.rotate([0, 90, 0]);
      const met = turned.intersect(piece);
      created.push(turned, met);
      expect(met.volume()).toBeGreaterThan(0.1);
      // Open all the way through both pieces.
      const both = piece.add(next);
      created.push(both);
      expect(nearAxis(kernel, both, result.screw!.openThrough! / 2 - 0.05, created)).toBeLessThan(1e-6);
    } finally {
      dispose(created);
    }
  });

  it("refuses a plug too narrow to be a ring, naming the opening that takes one, and any lid but a screw-in lid", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      // 10 across with a 1 mm wall: an 8 mm opening, whose plug would have a hole of 3.6, under 4; it takes 9.4, the
      // hole and twice the plug's wall, the gap and the thread's depth, named 9.5 across the corners.
      const narrow = openTube(kernel, created, 10, 30, 1);
      const solid = lidForSolid(kernel, narrow, normalizeLidOptions({ ...SCREW_IN, openThrough: true }));
      expect(solid).toEqual({ error: { code: "openThroughSolid", diameter: 9.5 } });
      if ("error" in solid) expect(lidErrorMessage(solid.error)).toBe(t("lid.error.openThroughSolid", { diameter: `${(9.5).toLocaleString(numberLocale())} mm` }));
      // A tube with an opening as wide as named takes the ring.
      const named = lidForSolid(kernel, openTube(kernel, created, 11.5, 30, 1), normalizeLidOptions({ ...SCREW_IN, openThrough: true }));
      if ("error" in named) throw new Error(JSON.stringify(named.error));
      created.push(named.lid, named.screw!.thread!);
      expect(named.screw!.openThrough).toBeGreaterThanOrEqual(4);
      // Without it, the same tube takes a solid plug as before.
      const closed = lidForSolid(kernel, narrow, normalizeLidOptions(SCREW_IN));
      if ("error" in closed) throw new Error(JSON.stringify(closed.error));
      created.push(closed.lid, closed.screw!.thread!);
      expect(closed.screw!.hollow).toBe(false);
      const screw = lidForSolid(kernel, openTube(kernel, created), normalizeLidOptions({ ...SCREW_IN, type: "screw", openThrough: true }));
      expect(screw).toEqual({ error: { code: "openThroughType" } });
    } finally {
      dispose(created);
    }
  });

  it("leaves the plug whole in a tube that is narrower lower down, where its bore goes right through", async () => {
    const kernel = await runtime();
    const created: Solid[] = [];
    try {
      // 40 across, the opening 36 at the top and 33 below a step 20 mm down: the narrow bore goes right through.
      const wide = openTube(kernel, created);
      const outer = kernel.Manifold.cylinder(30, 19, 19, 192);
      const inner = kernel.Manifold.cylinder(32, 16.5, 16.5, 192).translate([0, 0, -1]);
      const sleeve = outer.subtract(inner).rotate([-90, 0, 0]);
      const stepped = wide.add(sleeve);
      created.push(outer, inner, sleeve, stepped);
      for (const openThrough of [false, true]) {
        const kept = lidForSolid(kernel, stepped, normalizeLidOptions({ ...SCREW_IN, openThrough }));
        const closed = lidForSolid(kernel, stepped, normalizeLidOptions({ ...SCREW_IN, openThrough, leaveOpenings: false }));
        if ("error" in kept || "error" in closed) throw new Error(JSON.stringify([kept, closed]));
        created.push(kept.lid, kept.screw!.thread!, closed.lid, closed.screw!.thread!);
        expect(kept.openings).toBeUndefined();
        expect(kept.lid.volume()).toBeCloseTo(closed.lid.volume(), 3);
      }
    } finally {
      dispose(created);
    }
  });
});
