import Module, { type Mat4 } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { DRAW_LATCH_TABS_OVERLAP } from "@/lib/lidDrawLatch";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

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

function roundedBox(W: number, H: number, D: number, r: number, wall: number): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const layer = (inset: number, y: number) =>
    k(k(Manifold.cube([W - 2 * inset, 0.02, D - 2 * inset], true)).translate([0, y, 0]));
  const steps = Array.from({ length: 13 }, (_, i) => (i / 12) * (Math.PI / 2));
  const outer = k(Manifold.hull([layer(0, 0.01), ...steps.map((a) => layer(r - r * Math.cos(a), H - r + r * Math.sin(a) - 0.01))]));
  const inner = k(k(Manifold.cube([W - 2 * (r + wall), H, D - 2 * (r + wall)], true)).translate([0, wall + H / 2, 0]));
  const res = outer.subtract(inner);
  disposeAll(created);
  return res;
}

function chamferedBox(W: number, H: number, D: number, c: number, wall: number): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const layer = (inset: number, y: number) =>
    k(k(Manifold.cube([W - 2 * inset, 0.02, D - 2 * inset], true)).translate([0, y, 0]));
  const outer = k(Manifold.hull([layer(0, 0.01), layer(0, H - c), layer(c, H - 0.01)]));
  const inner = k(k(Manifold.cube([W - 2 * (c + wall), H, D - 2 * (c + wall)], true)).translate([0, wall + H / 2, 0]));
  const res = outer.subtract(inner);
  disposeAll(created);
  return res;
}

function leaningBox(W: number, H: number, D: number, deg: number, wall: number): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const dx = Math.tan((deg * Math.PI) / 180) * H;
  const bW = W + 2 * dx;
  const bD = D + 2 * dx;
  const outer = k(Manifold.hull([
    k(k(Manifold.cube([bW, 0.02, bD], true)).translate([0, 0.01, 0])),
    k(k(Manifold.cube([W, 0.02, D], true)).translate([0, H - 0.01, 0])),
  ]));
  const inner = k(Manifold.hull([
    k(k(Manifold.cube([bW - 2 * wall, 0.02, bD - 2 * wall], true)).translate([0, wall, 0])),
    k(k(Manifold.cube([W - 2 * wall, 0.02, D - 2 * wall], true)).translate([0, H + 1, 0])),
  ]));
  const res = outer.subtract(inner);
  disposeAll(created);
  return res;
}

function wideFootBox(W: number, H: number, D: number, step: number, drop: number, wall: number): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const foot = k(k(Manifold.cube([W + 2 * step, H - drop, D + 2 * step], true)).translate([0, (H - drop) / 2, 0]));
  const topPart = k(k(Manifold.cube([W, H, D], true)).translate([0, H / 2, 0]));
  const inner = k(k(Manifold.cube([W - 2 * wall, H, D - 2 * wall], true)).translate([0, wall + H / 2, 0]));
  const res = k(foot.add(topPart)).subtract(inner);
  disposeAll(created);
  return res;
}

function innerRoundedBox(W: number, H: number, D: number, r: number, wall: number): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const outer = k(k(Manifold.cube([W, H, D], true)).translate([0, H / 2, 0]));
  const iw = W - 2 * wall;
  const id = D - 2 * wall;
  const straight = k(k(Manifold.cube([iw, H, id], true)).translate([0, wall + H / 2, 0]));
  const layer = (outset: number, y: number) =>
    k(k(Manifold.cube([iw + 2 * outset, 0.02, id + 2 * outset], true)).translate([0, y, 0]));
  const steps = Array.from({ length: 13 }, (_, i) => (i / 12) * (Math.PI / 2));
  const flare = k(Manifold.hull([
    layer(0, H - r),
    ...steps.map((a) => layer(r - r * Math.cos(a), H - r + r * Math.sin(a) + 0.01)),
    layer(r, H + 1),
  ]));
  const res = outer.subtract(k(straight.add(flare)));
  disposeAll(created);
  return res;
}

function roundPot(R: number, H: number, wall: number, opts: { roundTop?: number; leanDeg?: number } = {}): Solid {
  const { Manifold } = kernel;
  const created: Solid[] = [];
  const k = (s: Solid) => (created.push(s), s);
  const cyl = (r0: number, r1: number, h: number, z0: number) =>
    k(k(Manifold.cylinder(h, r0, r1, 48)).translate([0, 0, z0]));
  let outerZ: Solid;
  let innerZ: Solid;
  if (opts.roundTop) {
    const r = opts.roundTop;
    const layers = [cyl(R, R, 0.02, 0)];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * (Math.PI / 2);
      layers.push(cyl(R - r + r * Math.cos(a), R - r + r * Math.cos(a), 0.02, H - r + r * Math.sin(a) - 0.01));
    }
    outerZ = k(Manifold.hull(layers));
    innerZ = cyl(R - r - wall, R - r - wall, H, wall);
  } else {
    const dr = Math.tan(((opts.leanDeg ?? 0) * Math.PI) / 180) * H;
    outerZ = cyl(R + dr, R, H, 0);
    innerZ = cyl(R + dr - wall, R - wall, H, wall);
  }
  const res = k(outerZ.subtract(innerZ)).rotate([-90, 0, 0]);
  disposeAll(created);
  return res;
}

function verifyFit(label: string, body: Solid, partial: Partial<LidOptions>) {
  const options = normalizeLidOptions({ placeOnBox: true, ...partial });
  const res = lidForSolid(kernel, body, options);
  if ("error" in res) throw new Error(`${label}: unexpected error ${res.error.code}`);
  const created: { delete?: () => void }[] = [res.lid];
  const k = (s: Solid) => (created.push(s), s);
  try {
    let fullBody = body;
    if (res.hinge?.knuckles) { created.push(res.hinge.knuckles); fullBody = k(fullBody.add(res.hinge.knuckles)); }
    if (res.hinge?.cuts) { created.push(res.hinge.cuts); fullBody = k(fullBody.subtract(res.hinge.cuts)); }
    if (res.hinge?.pin) created.push(res.hinge.pin);
    if (res.hinge?.plugs) created.push(res.hinge.plugs);
    if (res.latch?.body) { created.push(res.latch.body); fullBody = k(fullBody.add(res.latch.body)); }
    if (res.latch?.clips) created.push(res.latch.clips);
    if (res.handle?.notch) { created.push(res.handle.notch); fullBody = k(fullBody.subtract(res.handle.notch)); }

    const closed = res.closed ? k(res.lid.transform(res.closed as unknown as Mat4)) : res.lid;
    expect(k(closed.intersect(fullBody)).volume(), `${label}: closed overlap`).toBeLessThan(0.02);

    const lidParts = res.lid.decompose();
    lidParts.forEach((p) => created.push(p));
    expect(lidParts, `${label}: lid pieces`).toHaveLength(1);

    const bodyParts = fullBody.decompose();
    bodyParts.forEach((p) => created.push(p));
    expect(bodyParts, `${label}: body pieces`).toHaveLength(1);

    if (res.latch?.clips && res.latch.style && ["bolt", "hook", "turn", "draw"].includes(res.latch.style)) {
      // A draw latch's lever is held by its small break-off tabs while it prints (#3166), about 0.06 mm³ to each plate.
      const heldByTabs = res.latch.style === "draw" ? DRAW_LATCH_TABS_OVERLAP * res.latch.count : 0;
      expect(k(res.latch.clips.intersect(fullBody)).volume(), `${label}: in-place vs body`).toBeLessThan(0.02 + heldByTabs);
      if (res.latch.style !== "draw") {
        expect(k(res.latch.clips.intersect(closed)).volume(), `${label}: in-place vs lid`).toBeLessThan(0.02);
      }
    } else if (res.latch?.clips && res.latch.inPlace) {
      const clipsClosed = res.closed ? k(res.latch.clips.transform(res.closed as unknown as Mat4)) : res.latch.clips;
      expect(k(clipsClosed.intersect(fullBody)).volume(), `${label}: in-place clip vs body`).toBeLessThan(0.02);
      expect(k(clipsClosed.intersect(closed)).volume(), `${label}: in-place clip vs lid`).toBeLessThan(0.02);
    }

    if (options.hinge && res.hinge && options.hingeStyle !== "pivot") {
      const radius = hingeKnuckleRadius(options);
      const kb = res.hinge.knuckles.boundingBox();
      const axis: [number, number, number] = [0, kb.max[1] - radius, kb.min[2] + radius];
      for (const angle of [2, 15, 45, 90]) {
        const turned = k(k(k(closed.translate([-axis[0], -axis[1], -axis[2]])).rotate([-angle, 0, 0])).translate(axis));
        expect(k(turned.intersect(fullBody)).volume(), `${label}: open ${angle}`).toBeLessThan(0.05);
      }
    } else if (!options.hinge && options.latches === 0) {
      for (const dy of [1, 4, 8]) {
        expect(k(k(closed.translate([0, dy, 0])).intersect(fullBody)).volume(), `${label}: lift ${dy}`).toBeLessThan(0.02);
      }
    }
  } finally {
    disposeAll(created);
  }
}

describe("Audit gp46-16: lids, hinges, and latches on boxes with non-straight walls", () => {
  it("clears hinged caps and stepped caps on rounded, chamfered, and wide-foot boxes", () => {
    const r6 = roundedBox(100, 40, 70, 6, 2);
    const c6 = chamferedBox(100, 45, 70, 6, 2.5);
    const wf6 = wideFootBox(90, 45, 65, 6, 6, 2.5);
    const wf2 = wideFootBox(90, 45, 65, 6, 2, 2.5);
    try {
      verifyFit("r6/cap/hinge", r6, { type: "cap", hinge: true, hingeStyle: "outside" });
      verifyFit("c6/cap/hinge", c6, { type: "cap", hinge: true, hingeStyle: "outside" });
      verifyFit("wf6/cap/hinge", wf6, { type: "cap", hinge: true, hingeStyle: "outside" });
      verifyFit("wf2/cap/plain", wf2, { type: "cap" });
      verifyFit("wf2/both/plain", wf2, { type: "both" });
      verifyFit("wf2/cap/hinge", wf2, { type: "cap", hinge: true, hingeStyle: "outside" });
    } finally {
      disposeAll([r6, c6, wf6, wf2]);
    }
  }, 60_000);

  it("clears hinged caps on rounded and outward-leaning round pots", () => {
    const potR3 = roundPot(35, 50, 2.5, { roundTop: 3 });
    const potLO5 = roundPot(35, 50, 2.5, { leanDeg: 5 });
    try {
      verifyFit("potR3/cap/hinge", potR3, { type: "cap", hinge: true, hingeStyle: "outside" });
      verifyFit("potLO5/cap/hinge", potLO5, { type: "cap", hinge: true, hingeStyle: "outside" });
    } finally {
      disposeAll([potR3, potLO5]);
    }
  }, 60_000);

  it("anchors outside hinges on inward-leaning walls and clears flush hinges on thick walls", () => {
    const li15 = leaningBox(90, 45, 65, -15, 2.5);
    const thickWall = leaningBox(90, 45, 65, -10, 6);
    try {
      verifyFit("li15/cap/hinge", li15, { type: "cap", hinge: true, hingeStyle: "outside" });
      verifyFit("li15/plug/hinge-pin4", li15, { type: "plug", hinge: true, hingeStyle: "outside", hingePin: 4 });
      verifyFit("thickWall/plug/flush", thickWall, { type: "plug", hinge: true, hingeStyle: "flush" });
      verifyFit("thickWall/flat/flush", thickWall, { type: "flat", hinge: true, hingeStyle: "flush" });
    } finally {
      disposeAll([li15, thickWall]);
    }
  }, 60_000);

  it("handles pivot hinges, stacking plug tops, and cap finger notches on non-straight walls", () => {
    const lo8 = leaningBox(90, 45, 65, 8, 2.5);
    const li2 = leaningBox(90, 45, 65, -2, 2.5);
    const li8 = leaningBox(90, 45, 65, -8, 2.5);
    const ir3 = innerRoundedBox(100, 45, 70, 3, 6);
    const r6 = roundedBox(100, 40, 70, 6, 2);
    try {
      verifyFit("lo8/plug/pivot", lo8, { type: "plug", hinge: true, hingeStyle: "pivot" });
      verifyFit("li2/plug/pivot", li2, { type: "plug", hinge: true, hingeStyle: "pivot" });
      const bad1 = lidForSolid(kernel, li8, normalizeLidOptions({ type: "plug", hinge: true, hingeStyle: "pivot" }));
      expect("error" in bad1 && bad1.error.code).toBe("pivotNoSides");
      const bad2 = lidForSolid(kernel, ir3, normalizeLidOptions({ type: "plug", hinge: true, hingeStyle: "pivot" }));
      expect("error" in bad2 && bad2.error.code).toBe("pivotNoSides");

      verifyFit("li8/plug/stackTop", li8, { type: "plug", stackTop: true });
      verifyFit("ir3/plug/stackTop", ir3, { type: "plug", stackTop: true });
      verifyFit("r6/cap/notch", r6, { type: "cap", handle: "notch" });
    } finally {
      disposeAll([lo8, li2, li8, ir3, r6]);
    }
  }, 60_000);

  it("keeps all latch styles clear of bulging walls, anchored on receding walls, and hook pin head joined", () => {
    const sb = straightBox(100, 45, 70, 2.5);
    const r6 = roundedBox(100, 40, 70, 6, 2);
    const li8 = leaningBox(90, 45, 65, -8, 2.5);
    const wf6 = wideFootBox(90, 45, 65, 6, 6, 2.5);
    try {
      verifyFit("straight/hook", sb, { type: "plug", latches: 1, latchStyle: "hook" });
      for (const latchStyle of ["clip", "slider", "bolt", "snap", "draw", "turn", "hook"] as const) {
        verifyFit(`r6/${latchStyle}`, r6, { type: "plug", latches: 1, latchStyle });
        verifyFit(`li8/${latchStyle}`, li8, { type: "plug", latches: 1, latchStyle });
        verifyFit(`wf6/${latchStyle}`, wf6, { type: "plug", latches: 1, latchStyle });
      }
      verifyFit("r6/clip-inPlace", r6, { type: "plug", latches: 1, latchStyle: "clip", latchInPlace: true });
    } finally {
      disposeAll([sb, r6, li8, wf6]);
    }
  }, 60_000);

  it("joins a draw latch's break-off tabs to walls that lean inward or step back (#3166)", () => {
    const { Manifold } = kernel;
    const stepped = straightBox(90, 42, 65, 5).subtract(Manifold.cube([200, 100, 4], true).translate([0, 72, 32.5]));
    const cases: [string, Solid, number][] = [
      ["straight", straightBox(90, 42, 65, 2.5), 12],
      ["leans 10", leaningBox(90, 42, 70, -10, 2.5), 20],
      ["leans 12", leaningBox(90, 42, 70, -12, 2.5), 12],
      ["steps back", stepped, 12],
      ["leans out 10", leaningBox(90, 42, 70, 10, 2.5), 12],
      ["steps back below", straightBox(90, 42, 65, 5).subtract(Manifold.cube([200, 24.5, 3], true).translate([0, 12.25, 32.5])), 12],
    ];
    for (const [label, solid, latchWidth] of cases) {
      const result = lidForSolid(kernel, solid, normalizeLidOptions({ latches: 1, latchStyle: "draw", latchSides: "front", latchWidth }));
      if ("error" in result) throw new Error(`${label}: ${JSON.stringify(result.error)}`);
      const whole = solid.add(result.latch!.body);
      const parts = whole.decompose();
      expect(parts.length, label).toBe(1);
      expect(result.latch!.clips!.intersect(whole).volume(), label).toBeGreaterThan(0.05);
      disposeAll([whole, ...parts]);
    }
  });

  // What fitted already is not touched: a rib, a raised letter or a window in the wall is no leaning wall.
  it("leaves lids alone on upright walls with a rib, a relief or a window", () => {
    const { Manifold } = kernel;
    const created: Solid[] = [];
    const k = (solid: Solid) => (created.push(solid), solid);
    const cube = (from: [number, number, number], to: [number, number, number]) => k(k(Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate(from));
    const box = (height: number) => k(cube([-40, 0, -25], [40, height, 25]).subtract(cube([-38, 2, -23], [38, height + 1, 23])));
    try {
      const tall = box(50);
      verifyFit("window/stackTop", k(tall.subtract(cube([-30, 20, 20], [30, 43, 30]))), { type: "plug", stackTop: true, depth: 8 });
      verifyFit("relief/clip", k(tall.add(cube([-3, 5, 24], [3, 48, 25.6]))), { type: "plug", latches: 1, latchStyle: "clip" });
      const low = box(16);
      const partial = { type: "cap", hinge: true, hingeStyle: "outside", depth: 4 } as const;
      const plain = lidForSolid(kernel, low, normalizeLidOptions(partial));
      if ("error" in plain) return;
      created.push(plain.lid);
      verifyFit("rib/cap/hinge", k(low.add(cube([-38, 0, -27], [-36, 8, -24]))), partial);
    } finally {
      created.forEach((solid) => solid.delete());
    }
  }, 60_000);

  it("does not take click bumps for a wall in the way: a hinged cap on a low box with a rib behind", () => {
    const { Manifold } = kernel;
    const created: Solid[] = [];
    const k = (solid: Solid) => (created.push(solid), solid);
    const cube = (from: [number, number, number], to: [number, number, number]) => k(k(Manifold.cube([to[0] - from[0], to[1] - from[1], to[2] - from[2]])).translate(from));
    try {
      const box = k(cube([-50, 0, -35], [50, 16, 35]).subtract(cube([-48, 2, -33], [48, 17, 33])));
      const ribbed = k(box.add(cube([-1.5, 0, -37], [1.5, 15, -34])));
      const options = normalizeLidOptions({ type: "cap", hinge: true, hingeStyle: "outside", clickBumps: true });
      const volumes = [box, ribbed].map((body) => {
        const result = lidForSolid(kernel, body, options);
        if ("error" in result) throw new Error(result.error.code);
        [result.lid, result.hinge?.knuckles, result.hinge?.cuts, result.hinge?.pin, result.clickBumps?.dimples].forEach((solid) => solid && created.push(solid));
        return result.lid.volume();
      });
      // The rib takes a little of the rim; a hinge moved out for it would add over 1,000 mm³.
      expect(Math.abs(volumes[1] - volumes[0])).toBeLessThan(50);
    } finally {
      created.forEach((solid) => solid.delete());
    }
  }, 60_000);
});
