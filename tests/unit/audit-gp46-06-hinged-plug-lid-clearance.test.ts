import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module, { type Mat4 } from "manifold-3d";
import { hingeKnuckleRadius, lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

afterAll(() => {
  new Set(created).forEach((value) => value.delete?.());
});

function openBox(width: number, depth: number, height: number, wall: number): Solid {
  const outer = keep(keep(kernel.Manifold.cube([width, height, depth], true)).translate([0, height / 2, 0]));
  const inner = keep(keep(kernel.Manifold.cube([width - 2 * wall, height, depth - 2 * wall], true)).translate([0, wall + height / 2, 0]));
  return keep(outer.subtract(inner));
}

function maxOpeningOverlap(
  box: Solid,
  boxDepth: number,
  boxHeight: number,
  options: LidOptions,
  angles: readonly number[],
): number {
  const res = lidForSolid(kernel, box, options);
  if ("error" in res) throw new Error(`lidForSolid failed: ${JSON.stringify(res.error)}`);
  expect(res.lid.status()).toBe("NoError");
  expect(res.lid.decompose().length).toBe(1);
  keep(res.lid);
  if (res.hinge?.knuckles) keep(res.hinge.knuckles);
  if (res.hinge?.cuts) keep(res.hinge.cuts);
  if (res.hinge?.pin) keep(res.hinge.pin);
  if (res.hinge?.plugs) keep(res.hinge.plugs);

  let body = box;
  if (res.hinge?.knuckles) body = keep(body.add(res.hinge.knuckles));
  if (res.hinge?.cuts) body = keep(body.subtract(res.hinge.cuts));
  const lid0 = res.closed ? keep(res.lid.transform(res.closed as unknown as Mat4)) : res.lid;

  const radius = hingeKnuckleRadius(options);
  const back = boxDepth / 2;
  const axisY = boxHeight + options.thickness - radius;
  const axisZ = options.hingeStyle === "flush" ? -(back - radius) : -(back + radius + options.hingeGap);

  let maxOv = 0;
  for (const deg of angles) {
    const rotated = deg === 0
      ? lid0
      : keep(keep(keep(lid0.translate([0, -axisY, -axisZ])).rotate([-deg, 0, 0])).translate([0, axisY, axisZ]));
    const hit = keep(body.intersect(rotated));
    const vol = hit.volume();
    if (vol > maxOv) maxOv = vol;
  }
  return maxOv;
}

describe("Audit gp46-06: hinged plug lids clear the front wall while opening", () => {
  it("opens without colliding for outside-hinged plug lids with deep lips or tight gaps", () => {
    const box60 = openBox(60, 45, 36, 3.5);
    const box30 = openBox(30, 30, 30, 2.5);
    const angles = [0, 1, 2, 5, 10, 15, 30, 60, 90, 135, 170];

    for (const [label, box, D, H, patch] of [
      ["outside-60-d5", box60, 45, 36, { depth: 5, gap: 0.25, thickness: 3 }],
      ["outside-60-d10", box60, 45, 36, { depth: 10, gap: 0.25, thickness: 3 }],
      ["outside-30-d5-g015", box30, 30, 30, { depth: 5, gap: 0.15, thickness: 3 }],
    ] as const) {
      const opts = normalizeLidOptions({ type: "plug", hinge: true, hingeStyle: "outside", placeOnBox: true, ...patch });
      const maxOv = maxOpeningOverlap(box, D, H, opts, angles);
      expect(maxOv, label).toBeLessThan(0.02);
    }
  });

  it("opens without colliding for flush-hinged plug lids with deep lips", () => {
    const box60 = openBox(60, 45, 36, 3.5);
    const angles = [0, 1, 2, 5, 10, 15, 30, 60, 90, 120];

    for (const depth of [5, 8, 10]) {
      const opts = normalizeLidOptions({
        type: "plug",
        hinge: true,
        hingeStyle: "flush",
        depth,
        gap: 0.25,
        thickness: 3,
        placeOnBox: true,
      });
      const maxOv = maxOpeningOverlap(box60, 45, 36, opts, angles);
      expect(maxOv, `flush-d${depth}`).toBeLessThan(0.02);
    }
  });
});
