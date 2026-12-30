import Module, { type Mat4 } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  LID_THREAD_STANDARD_SPECS,
  hingeKnuckleRadius,
  lidForSolid,
  normalizeLidOptions,
  type LidOptions,
  type LidThreadStandard,
} from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

function disposeAll(items: { delete?: () => void }[]) {
  for (const x of new Set(items)) x?.delete?.();
}

function straightBox(W: number, H: number, D: number, wall: number): Solid {
  const { Manifold } = kernel;
  const o = Manifold.cube([W, H, D], true).translate([0, H / 2, 0]);
  const i = Manifold.cube([W - 2 * wall, H, D - 2 * wall], true).translate([0, wall + H / 2, 0]);
  const r = o.subtract(i);
  o.delete();
  i.delete();
  return r;
}

function makeNeck(
  outerDiam: number,
  H: number,
  wall: number,
  bead?: { zFromTop: number; height: number; out: number },
): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const R = outerDiam / 2;
  const cyl = (r0: number, r1: number, h: number, z0: number) =>
    k(k(Manifold.cylinder(h, r0, r1, 64)).translate([0, 0, z0]));
  let outer = cyl(R, R, H, 0);
  if (bead) {
    const zMid = H - bead.zFromTop;
    const ring = k(Manifold.hull([
      cyl(R - 0.2, R - 0.2, 0.02, zMid - bead.height / 2 - bead.out),
      cyl(R + bead.out, R + bead.out, bead.height, zMid - bead.height / 2),
      cyl(R - 0.2, R - 0.2, 0.02, zMid + bead.height / 2 + bead.out),
    ]));
    outer = k(outer.add(ring));
  }
  const inner = cyl(R - wall, R - wall, H, wall);
  const res = k(outer.subtract(inner)).rotate([-90, 0, 0]);
  disposeAll(created);
  return res;
}

function dividedBox(kind: "straight" | "rounded" | "leanOut" | "wideFoot2"): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const W = 140, H = 45, D = 70, wall = 2.5;
  let outer: Solid;
  let inner: Solid;
  if (kind === "straight") {
    outer = k(k(Manifold.cube([W, H, D], true)).translate([0, H / 2, 0]));
    inner = k(k(Manifold.cube([W - 2 * wall, H, D - 2 * wall], true)).translate([0, wall + H / 2, 0]));
  } else if (kind === "rounded") {
    const r = 5;
    const layer = (inset: number, y: number) =>
      k(k(Manifold.cube([W - 2 * inset, 0.02, D - 2 * inset], true)).translate([0, y, 0]));
    const steps = Array.from({ length: 13 }, (_, i) => (i / 12) * (Math.PI / 2));
    outer = k(Manifold.hull([layer(0, 0.01), ...steps.map((a) => layer(r - r * Math.cos(a), H - r + r * Math.sin(a) - 0.01))]));
    inner = k(k(Manifold.cube([W - 2 * (r + wall), H, D - 2 * (r + wall)], true)).translate([0, wall + H / 2, 0]));
  } else if (kind === "leanOut") {
    const dx = Math.tan((8 * Math.PI) / 180) * H;
    outer = k(Manifold.hull([
      k(k(Manifold.cube([W + 2 * dx, 0.02, D + 2 * dx], true)).translate([0, 0.01, 0])),
      k(k(Manifold.cube([W, 0.02, D], true)).translate([0, H - 0.01, 0])),
    ]));
    inner = k(Manifold.hull([
      k(k(Manifold.cube([W + 2 * dx - 2 * wall, 0.02, D + 2 * dx - 2 * wall], true)).translate([0, wall, 0])),
      k(k(Manifold.cube([W - 2 * wall, 0.02, D - 2 * wall], true)).translate([0, H + 1, 0])),
    ]));
  } else {
    outer = k(k(k(Manifold.cube([W + 10, H - 2, D + 10], true)).translate([0, (H - 2) / 2, 0])).add(k(k(Manifold.cube([W, H, D], true)).translate([0, H / 2, 0]))));
    inner = k(k(Manifold.cube([W - 2 * wall, H, D - 2 * wall], true)).translate([0, wall + H / 2, 0]));
  }
  let res = k(outer.subtract(inner));
  for (const pos of [-23, 23]) {
    res = k(res.add(k(k(k(Manifold.cube([3, H, D + 40], true)).translate([pos, H / 2, 0])).intersect(outer))));
  }
  const out = res.translate([0, 0, 0]);
  disposeAll(created);
  return out;
}

function checkSplitCap(label: string, body: Solid, partial: Partial<LidOptions>, wantLids: number) {
  const options = normalizeLidOptions({ placeOnBox: true, ...partial });
  const res = lidForSolid(kernel, body, options);
  if ("error" in res) throw new Error(`${label}: ${res.error.code}`);
  const created: { delete?: () => void }[] = [res.lid];
  const k = (s: Solid) => (created.push(s), s);
  try {
    let fullBody = body;
    if (res.hinge?.knuckles) { created.push(res.hinge.knuckles); fullBody = k(fullBody.add(res.hinge.knuckles)); }
    if (res.hinge?.pin) created.push(res.hinge.pin);
    if (res.clickBumps?.dimples) { created.push(res.clickBumps.dimples); fullBody = k(fullBody.subtract(res.clickBumps.dimples)); }
    const closed = k(res.lid.transform(res.closed as unknown as Mat4));
    expect(k(closed.intersect(fullBody)).volume(), `${label} closedOv`).toBeLessThan(0.02);
    const lidParts = res.lid.decompose();
    lidParts.forEach((p) => created.push(p));
    expect(lidParts, `${label} lidPieces`).toHaveLength(wantLids);
    const bodyParts = fullBody.decompose();
    bodyParts.forEach((p) => created.push(p));
    expect(bodyParts, `${label} bodyPieces`).toHaveLength(1);
    if (options.hinge && res.hinge) {
      const radius = hingeKnuckleRadius(options);
      const kb = res.hinge.knuckles.boundingBox();
      const axisY = kb.max[1] - radius;
      const axis: [number, number, number] = options.hingeSide === "front" ? [0, axisY, kb.max[2] - radius] : [0, axisY, kb.min[2] + radius];
      const dir = options.hingeSide === "front" ? 1 : -1;
      for (const a of [5, 45, 90]) {
        const turned = k(k(k(closed.translate([-axis[0], -axis[1], -axis[2]])).rotate([dir * a, 0, 0])).translate(axis));
        expect(k(turned.intersect(fullBody)).volume(), `${label} open${a}`).toBeLessThan(0.05);
      }
    }
  } finally {
    disposeAll(created);
  }
}

describe("Audit gp46-20: standard threads, split caps, and feature-bearing walls", () => {
  it("places standard screw cap tethers below cap mouth, catches narrow neck beads, and avoids flushBase voids", () => {
    const gl = makeNeck(LID_THREAD_STANDARD_SPECS.gl45.minor, 40, 3);
    const beadMid = makeNeck(LID_THREAD_STANDARD_SPECS.gl45.minor, 40, 3, { zFromTop: 7.5, height: 0.6, out: 1.2 });
    const beadLow = makeNeck(LID_THREAD_STANDARD_SPECS.pco1881.minor, 30, 2.9, { zFromTop: 13, height: 2, out: 2 });
    const created: { delete?: () => void }[] = [gl, beadMid, beadLow];
    const k = (s: Solid) => (created.push(s), s);
    try {
      const tetherRes = lidForSolid(kernel, gl, normalizeLidOptions({ type: "screw", threadStandard: "gl45", tether: true, placeOnBox: true }));
      if ("error" in tetherRes) throw new Error(tetherRes.error.code);
      created.push(tetherRes.lid, tetherRes.screw!.thread!, tetherRes.tether!.bead, tetherRes.tether!.part);
      const glBody = k(k(gl.add(tetherRes.screw!.thread!)).add(tetherRes.tether!.bead));
      const glClosed = k(tetherRes.lid.transform(tetherRes.closed as unknown as Mat4));
      expect(k(glClosed.intersect(glBody)).volume()).toBeLessThan(0.02);
      const glBodyParts = glBody.decompose();
      glBodyParts.forEach((p) => created.push(p));
      expect(glBodyParts).toHaveLength(1);

      const refused = lidForSolid(kernel, beadMid, normalizeLidOptions({ type: "screw", threadStandard: "gl45" }));
      expect("error" in refused && refused.error.code).toBe("screwStandardNeck");

      const flushRes = lidForSolid(kernel, beadLow, normalizeLidOptions({ type: "screw", threadStandard: "pco1881", flushBase: true, placeOnBox: true }));
      if ("error" in flushRes) throw new Error(flushRes.error.code);
      created.push(flushRes.lid, flushRes.screw!.thread!);
      const flushBody = k(beadLow.add(flushRes.screw!.thread!));
      const flushParts = flushBody.decompose();
      flushParts.forEach((p) => created.push(p));
      expect(flushParts).toHaveLength(1);
      const flushClosed = k(flushRes.lid.transform(flushRes.closed as unknown as Mat4));
      expect(k(flushClosed.intersect(flushBody)).volume()).toBeLessThan(0.02);
    } finally {
      disposeAll(created);
    }
  }, 20_000);

  it("takes a neck with a groove at any height, and a screw-in lid with a bead on the outside", () => {
    const { Manifold } = kernel;
    const created: { delete?: () => void }[] = [];
    const k = (s: Solid) => (created.push(s), s);
    const code = (body: Solid, options: Partial<LidOptions>) => {
      const result = lidForSolid(kernel, body, normalizeLidOptions(options));
      if ("error" in result) return result.error.code;
      created.push(result.lid, ...(result.screw?.thread ? [result.screw.thread] : []));
      return "made";
    };
    try {
      const minor = LID_THREAD_STANDARD_SPECS.gl45.minor;
      const neck = k(makeNeck(minor, 40, 3));
      const made = (options: Partial<LidOptions>, shape: (z: number) => Solid, heights: number[]) => heights.map((z) => code(shape(z), options));
      const groove = (z: number) => {
        const ring = k(k(Manifold.cylinder(1, minor, minor, 64)).subtract(k(Manifold.cylinder(1, minor / 2 - 0.5, minor / 2 - 0.5, 64))));
        return k(neck.subtract(k(k(ring.rotate([-90, 0, 0])).translate([0, 40 - z - 0.5, 0]))));
      };
      // Between the four heights a neck was always looked at.
      expect(made({ type: "screw", threadStandard: "gl45" }, groove, [2.6, 7.4, 12.2])).toEqual(["made", "made", "made"]);
      const bead = (z: number) => k(makeNeck(60, 40, 3, { zFromTop: z, height: 0.6, out: 1 }));
      expect(made({ type: "screwIn", threadTurns: 4 }, bead, [4.5, 7.5, 10.5])).toEqual(["made", "made", "made"]);
      // A small hole through the wall opens the ring where it is looked at.
      const pot = k(makeNeck(60, 40, 3));
      const drilled = (z: number) => k(pot.subtract(k(k(Manifold.cylinder(40, 1, 1, 16)).translate([0, 40 - z, 0]))));
      expect(made({ type: "screwIn", threadTurns: 4 }, drilled, [2, 4.5, 7.5, 10.5])).toEqual(["made", "made", "made", "made"]);
      // A bead within the lid's play.
      const slight = (z: number) => k(makeNeck(60, 40, 3, { zFromTop: z, height: 0.6, out: 0.4 }));
      expect(made({ type: "bayonet", depth: 15, gap: 0.5 }, slight, [5, 7, 9, 12])).toEqual(["made", "made", "made", "made"]);
    } finally {
      disposeAll(created);
    }
  }, 20_000);

  it("clips split cap and both lids to the whole box outer walls across straight and non-straight walls", () => {
    const straight = dividedBox("straight");
    const rounded = dividedBox("rounded");
    const leanOut = dividedBox("leanOut");
    const wideFoot2 = dividedBox("wideFoot2");
    try {
      checkSplitCap("straight/cap", straight, { type: "cap", split: "each" }, 3);
      checkSplitCap("straight/both", straight, { type: "both", split: "each" }, 3);
      checkSplitCap("straight/cap/hinge", straight, { type: "cap", split: "each", hinge: true, hingeStyle: "outside" }, 3);
      checkSplitCap("straight/cap/bumps", straight, { type: "cap", split: "each", clickBumps: true }, 3);
      checkSplitCap("rounded/cap/hinge", rounded, { type: "cap", split: "each", hinge: true, hingeStyle: "outside" }, 3);
      checkSplitCap("leanOut/cap/hingeFront", leanOut, { type: "cap", split: "custom", splitCounts: [2, 1], hinge: true, hingeStyle: "outside", hingeSide: "front" }, 2);
      checkSplitCap("wideFoot2/cap", wideFoot2, { type: "cap", split: "each" }, 3);
    } finally {
      disposeAll([straight, rounded, leanOut, wideFoot2]);
    }
  }, 25_000);

  it("keeps latches and cap hinges unshifted or anchored on feature-bearing straight walls", () => {
    const { Manifold } = kernel;
    const W = 100, H = 50, D = 70, wall = 3;
    const created: { delete?: () => void }[] = [];
    const k = (s: Solid) => (created.push(s), s);
    try {
      const plain = k(straightBox(W, H, D, wall));
      // Small raised sign centered between clip cheeks (1.5 mm proud): must not shift or detach cheeks.
      const signCenter = k(plain.add(k(k(Manifold.cube([10, 10, 1.5], true)).translate([0, 35, D / 2 + 0.75]))));
      // Center vertical rib (3 mm proud): shifts clip/draw forward, both cheeks must stay anchored (bodyPieces === 1).
      const ribCenter = k(plain.add(k(k(Manifold.cube([4, 46, 3], true)).translate([0, 23, D / 2 + 1.5]))));

      for (const [label, body, opts] of [
        ["signCenter/clip", signCenter, { type: "plug", latches: 1, latchStyle: "clip" } as Partial<LidOptions>],
        ["signCenter/clipInPlace", signCenter, { type: "plug", latches: 1, latchStyle: "clip", latchInPlace: true } as Partial<LidOptions>],
        ["ribCenter/clip", ribCenter, { type: "plug", latches: 1, latchStyle: "clip" } as Partial<LidOptions>],
        ["ribCenter/draw", ribCenter, { type: "plug", latches: 1, latchStyle: "draw" } as Partial<LidOptions>],
      ] as const) {
        const res = lidForSolid(kernel, body, normalizeLidOptions({ placeOnBox: true, ...opts }));
        if ("error" in res) throw new Error(`${label}: ${res.error.code}`);
        created.push(res.lid);
        let fullBody = body;
        if (res.latch?.body) { created.push(res.latch.body); fullBody = k(fullBody.add(res.latch.body)); }
        if (res.latch?.clips) created.push(res.latch.clips);
        const closed = k(res.lid.transform(res.closed as unknown as Mat4));
        expect(k(closed.intersect(fullBody)).volume(), `${label} closedOv`).toBeLessThan(0.02);
        const bodyParts = fullBody.decompose();
        bodyParts.forEach((p) => created.push(p));
        expect(bodyParts, `${label} bodyPieces`).toHaveLength(1);
        const lidParts = res.lid.decompose();
        lidParts.forEach((p) => created.push(p));
        expect(lidParts, `${label} lidPieces`).toHaveLength(1);
      }

      // Verify signCenter clip latch body matches plain box bounding box (not shifted outward by the 1.5 mm sign).
      const plainClip = lidForSolid(kernel, plain, normalizeLidOptions({ type: "plug", latches: 1, latchStyle: "clip", placeOnBox: true }));
      const signClip = lidForSolid(kernel, signCenter, normalizeLidOptions({ type: "plug", latches: 1, latchStyle: "clip", placeOnBox: true }));
      if ("error" in plainClip || "error" in signClip) throw new Error("unexpected error");
      created.push(plainClip.lid, plainClip.latch!.body, plainClip.latch!.clips!, signClip.lid, signClip.latch!.body, signClip.latch!.clips!);
      expect(signClip.latch!.body.boundingBox().max[2]).toBeCloseTo(plainClip.latch!.body.boundingBox().max[2], 4);
    } finally {
      disposeAll(created);
    }
  }, 15_000);
});
