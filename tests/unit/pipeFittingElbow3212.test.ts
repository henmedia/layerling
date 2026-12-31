import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  pipeFittingFieldsOf,
  pipeFittingMcpUpdatePatch,
  pipeFittingPlan,
  pipeFittingResolvedPatch,
  pipeFittingScaledPatch,
  pipeFittingSizedPatch,
  validatePipeFittingMcpParams,
  type PipeFittingFields,
} from "@/lib/pipeFittingPlan";
import { createPipeFittingGeometry } from "@/lib/pipeFittingMesh";
import { PIPE_TEST_RING_HEIGHT, pipeTestRings, pipeTestRingsShape } from "@/lib/pipeTestRings";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/* Discussion #3212, second round: elbows up to 180 degrees, the distance from the bend's centre to an opening, test rings. */

const asset = toolbarShapeAssets.find((entry) => entry.kind === "pipeFitting")!;
const fitting = (fields: PipeFittingFields = {}): WorkplaneShape => makeShapeFromAsset(asset, { x: 0, z: 0 }, { pipeFittingType: "elbow", pipeFittingClearance: 0.2, ...fields });

/** Volume and open edges of a mesh, its corners joined by place. */
function meshFacts(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = flat.getAttribute("position");
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e3)).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let volume = 0;
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    volume += a.dot(b.clone().cross(c)) / 6;
    const t = [id(i), id(i + 1), id(i + 2)];
    if (new Set(t).size < 3) continue;
    for (let k = 0; k < 3; k += 1) edges.set(`${t[k]}>${t[(k + 1) % 3]}`, (edges.get(`${t[k]}>${t[(k + 1) % 3]}`) ?? 0) + 1);
  }
  let open = 0;
  for (const [edge, count] of edges) {
    const [u, v] = edge.split(">");
    if (count !== 1 || edges.get(`${v}>${u}`) !== 1) open += 1;
  }
  geometry.computeBoundingBox();
  return { volume, open, box: geometry.boundingBox! };
}

const ENDS: [string, PipeFittingFields][] = [
  ["equal sockets", {}],
  ["a wide and a narrow socket", { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 40 }],
  ["a narrow and a wide socket", { pipeFittingEndADiameter: 40, pipeFittingEndBDiameter: 100 }],
  ["a spigot below, end B longer", { pipeFittingEndAConnection: "spigot", pipeFittingEndBLength: 90 }],
  ["two spigots, tight bend", { pipeFittingEndAConnection: "spigot", pipeFittingEndBConnection: "spigot", pipeFittingBendRadius: 1 }],
  ["sockets, tight bend, thick wall", { pipeFittingBendRadius: 1, pipeFittingWall: 6 }],
  ["both distances set, end B lower", { pipeFittingEndACentre: 150, pipeFittingEndBCentre: 304.8 }],
];

describe("elbow angles up to 180 degrees", () => {
  for (const [name, ends] of ENDS) {
    it(`${name}: closed mesh of the size the plan says, on the plate, at every angle`, () => {
      for (const angle of [15, 45, 90, 90.01, 110, 135, 160, 179.9, 180]) {
        const fields = { pipeFittingType: "elbow" as const, pipeFittingAngle: angle, ...ends };
        const plan = pipeFittingPlan(fields);
        const { volume, open, box } = meshFacts(createPipeFittingGeometry(fields, 48));
        expect(open, `${angle}`).toBe(0);
        expect(volume, `${angle}`).toBeGreaterThan(0);
        // The rings are polygons, so the mesh may stay a little inside the round body.
        const slack = 0.002 * Math.max(plan.width, plan.height) + 0.02;
        for (const [got, want] of [[box.min.x, -plan.width / 2], [box.max.x, plan.width / 2], [box.min.y, 0], [box.max.y, plan.height], [box.max.z - box.min.z, plan.depth]]) {
          expect(Math.abs(got - want), `${angle}`).toBeLessThan(slack);
        }
      }
    }, 30000);
  }

  it("leaves elbows up to 90 degrees as they were in 1.219.0", () => {
    const plan = pipeFittingPlan({});
    expect([plan.width, plan.height, plan.depth, plan.yOffset]).toEqual([106.7941, 106.7941, 55.2, 0]);
    expect(pipeFittingPlan({ pipeFittingBendRadius: 1 }).bendRadius).toBeCloseTo(26.1, 5);
    for (const angle of [15, 60, 90]) {
      const at = pipeFittingPlan({ pipeFittingAngle: angle, pipeFittingEndBLength: 200, pipeFittingEndBDiameter: 200 });
      expect(at.yOffset).toBe(0);
      expect(at.ends.b.straight).toBe(0);
    }
  });

  it("keeps the two ends of a U-bend apart at the tightest radius", () => {
    for (const angle of [100, 135, 180]) {
      for (const [, ends] of ENDS) {
        const plan = pipeFittingPlan({ ...ends, pipeFittingAngle: angle, pipeFittingBendRadius: 1 });
        const { sin, cos } = { sin: Math.sin(plan.angleRad), cos: Math.cos(plan.angleRad) };
        const wallA = Math.max(plan.bodyOuterRadius, plan.ends.a.rimOuterRadius);
        const left = Math.min(...plan.ends.b.outerProfile.map((pt) => plan.bendRadius * (1 - cos) + (plan.ends.b.totalEndLength - pt.s) * sin - pt.r * -cos));
        expect(left - wallA).toBeGreaterThanOrEqual(1.49);
      }
    }
  });

  it("stands on end B where that reaches lower, and stays on the plate", () => {
    const start = fitting({ pipeFittingAngle: 180 });
    const patch = pipeFittingResolvedPatch(start, { pipeFittingEndBLength: 85 });
    expect(patch.elevation ?? 0).toBeCloseTo(0, 6);
    expect(patch.height! - start.height).toBeCloseTo(60, 3);
    expect(pipeFittingPlan(pipeFittingFieldsOf({ ...start, ...patch })).yOffset).toBeCloseTo(60, 3);
  });

  it("keeps end A in place when a tilted one gets a longer end B", () => {
    const start = { ...fitting({ pipeFittingAngle: 180 }), rotationX: 90, elevation: 40 };
    const next = { ...start, ...pipeFittingResolvedPatch(start, { pipeFittingEndBLength: 85 }) };
    const rim = (shape: WorkplaneShape) => {
      const plan = pipeFittingPlan(pipeFittingFieldsOf(shape));
      return new THREE.Vector3(plan.xOffset, plan.yOffset - plan.height / 2, 0)
        .applyEuler(new THREE.Euler(Math.PI / 2, 0, 0))
        .add(new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z));
    };
    expect(rim(next).distanceTo(rim(start))).toBeLessThan(0.01);
  });
});

describe("from the centre of the bend to an opening", () => {
  it("measures from where the axes cross, past 90 degrees from the top of the bend, and never jumps", () => {
    const at = (angle: number) => pipeFittingPlan({ pipeFittingAngle: angle, pipeFittingBendRadius: 60 }).ends.a;
    expect(at(90).centre).toBeCloseTo(60 + at(90).totalEndLength, 3);
    expect(at(45).centre).toBeCloseTo(60 * Math.tan(Math.PI / 8) + at(45).totalEndLength, 3);
    expect(at(180).centre).toBeCloseTo(at(90).centre, 6);
    expect(Math.abs(at(90.01).centre - at(89.99).centre)).toBeLessThan(0.02);
  });

  it("gives a 12 inch drop with a straight pipe, and the socket keeps its depth", () => {
    const patch = pipeFittingResolvedPatch(fitting(), { pipeFittingEndACentre: 304.8 });
    const plan = pipeFittingPlan(pipeFittingFieldsOf({ ...fitting(), ...patch }));
    expect(plan.ends.a.centre).toBe(304.8);
    expect(plan.ends.a.length).toBe(25);
    // From the opening on the plate up to the axis of end B.
    expect(plan.height - Math.max(plan.bodyOuterRadius, plan.ends.b.rimOuterRadius)).toBeCloseTo(304.8, 3);
    expect(patch.pipeFittingEndBCentre).toBeUndefined();
  });

  it("keeps the distance when the bend, the socket or the diameter changes", () => {
    let shape = { ...fitting(), ...pipeFittingResolvedPatch(fitting(), { pipeFittingEndACentre: 304.8 }) };
    for (const edits of [{ pipeFittingBendRadius: 90 }, { pipeFittingEndALength: 40 }, { pipeFittingEndADiameter: 80 }, { pipeFittingAngle: 180 }]) {
      shape = { ...shape, ...pipeFittingResolvedPatch(shape, edits) };
      expect(pipeFittingPlan(pipeFittingFieldsOf(shape)).ends.a.centre).toBe(304.8);
    }
  });

  it("goes no shorter than the end allows and no further than 500 mm more", () => {
    const { minCentre } = pipeFittingPlan({}).ends.b;
    expect(pipeFittingResolvedPatch(fitting(), { pipeFittingEndBCentre: 1 }).pipeFittingEndBCentre).toBeUndefined();
    expect(pipeFittingPlan({ pipeFittingEndBCentre: 9999 }).ends.b.centre).toBeCloseTo(minCentre + 500, 3);
  });
});

describe("pulling an elbow to a size", () => {
  const start = (fields: PipeFittingFields) => {
    const shape = fitting(fields);
    return { ...shape, ...pipeFittingResolvedPatch(shape, {}) };
  };
  const cases: [string, PipeFittingFields][] = [
    ["90", {}],
    ["90 with a drop", { pipeFittingEndACentre: 200, pipeFittingEndBCentre: 180 }],
    ["135", { pipeFittingAngle: 135 }],
    ["135, end B lower", { pipeFittingAngle: 135, pipeFittingEndBCentre: 260 }],
    ["180", { pipeFittingAngle: 180 }],
    ["180, end B lower", { pipeFittingAngle: 180, pipeFittingEndBLength: 80 }],
    ["180, end A lower", { pipeFittingAngle: 180, pipeFittingEndACentre: 220 }],
  ];
  for (const [name, fields] of cases) {
    it(`${name}: reaches a height and a width, larger and a little smaller`, () => {
      const shape = start(fields);
      for (const factor of [0.93, 1.3]) {
        const high = pipeFittingSizedPatch(shape, { height: shape.height * factor });
        expect(high.height, `height ${factor}`).toBeCloseTo(shape.height * factor, 1);
        const wide = pipeFittingSizedPatch(shape, { width: shape.width! * factor });
        expect(wide.width, `width ${factor}`).toBeCloseTo(shape.width! * factor, 1);
        const both = pipeFittingScaledPatch(shape, factor);
        expect(both.height, `both ${factor}`).toBeCloseTo(shape.height * factor, 1);
        for (const patch of [high, wide, both]) {
          expect(patch.pipeFittingEndADiameter ?? 50).toBe(50);
          const again = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...patch }));
          expect([again.width, again.height]).toEqual([patch.width, patch.height]);
        }
      }
    });
  }

  it("reaches the width through the bend with a straight piece at end B, and the height past an end at its limit", () => {
    for (const angle of [160, 165, 170, 175, 180]) {
      const shape = start({ pipeFittingAngle: angle, pipeFittingEndBCentre: 250 });
      expect(pipeFittingSizedPatch(shape, { width: shape.width! + 40 }).width, `${angle}`).toBeCloseTo(shape.width! + 40, 2);
    }
    for (const angle of [95, 100, 105]) {
      const shape = start({ pipeFittingAngle: angle, pipeFittingEndALength: 10, pipeFittingEndBCentre: 500 });
      expect(pipeFittingSizedPatch(shape, { height: shape.height + 50 }).height, `${angle}`).toBeCloseTo(shape.height + 50, 2);
    }
    // End A cannot get past here even at its longest: it stays as it was.
    const shape = start({ pipeFittingAngle: 180, pipeFittingEndALength: 10, pipeFittingEndBCentre: 9999 });
    expect(pipeFittingSizedPatch(shape, { height: shape.height + 50 })).toMatchObject({ height: shape.height, pipeFittingEndALength: 10 });
  });

  it("gives both a width and a height at once", () => {
    const shape = start({ pipeFittingAngle: 135 });
    expect(pipeFittingSizedPatch(shape, { width: 220, height: 260 })).toMatchObject({ width: expect.closeTo(220, 1), height: expect.closeTo(260, 1) });
  });

  it("leaves what the same request names, and makes the size with the rest", () => {
    const u = start({ pipeFittingAngle: 180 });
    const mcp = (shape: WorkplaneShape, params: Partial<WorkplaneShape>) => pipeFittingMcpUpdatePatch(shape, params, params as Record<string, unknown>);
    expect(mcp(u, { width: 220, pipeFittingEndBCentre: 200 })).toMatchObject({ width: expect.closeTo(220, 1), pipeFittingEndBCentre: 200 });
    expect(mcp(u, { width: 220, pipeFittingEndBLength: 40 })).toMatchObject({ width: expect.closeTo(220, 1), pipeFittingEndBLength: 40 });
    expect(mcp(u, { height: 270, pipeFittingEndBCentre: 200 })).toMatchObject({ height: expect.closeTo(270, 1), pipeFittingEndBCentre: 200 });
    expect(mcp(start({ pipeFittingAngle: 180, pipeFittingEndBLength: 80 }), { height: 220, pipeFittingEndACentre: 150 })).toMatchObject({ height: expect.closeTo(220, 1), pipeFittingEndACentre: 150 });
    expect(mcp(u, { width: 220, pipeFittingBendRadius: 60 }).pipeFittingBendRadius).toBe(60);
    const make = (fields: Partial<WorkplaneShape>) => makeShapeFromAsset(asset, { x: 0, z: 0 }, { pipeFittingType: "elbow", ...fields });
    expect(make({ pipeFittingEndACentre: 304.8, height: 150 }).pipeFittingEndACentre).toBe(304.8);
    expect(make({ pipeFittingEndBCentre: 304.8, width: 150 }).pipeFittingEndBCentre).toBe(304.8);
    expect(make({ pipeFittingEndACentre: 304.8, width: 150 })).toMatchObject({ width: expect.closeTo(150, 1), pipeFittingEndACentre: 304.8 });
  });

  it("makes a new U-bend with the width asked for", () => {
    for (const angle of [160, 175, 180]) {
      const made = makeShapeFromAsset(asset, { x: 0, z: 0 }, { pipeFittingType: "elbow", pipeFittingAngle: angle, width: 220 });
      expect(made.width).toBeCloseTo(220, 1);
      expect(pipeFittingPlan(pipeFittingFieldsOf(made)).width).toBe(made.width);
    }
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { pipeFittingType: "elbow", pipeFittingAngle: 180 }).pipeFittingBendRadius).toBeUndefined();
  });

  it("does not shorten an end for nothing when the other one is named", () => {
    const params = { height: 140, pipeFittingEndBLength: 100 };
    expect(pipeFittingMcpUpdatePatch(start({ pipeFittingAngle: 180, pipeFittingEndALength: 100, pipeFittingEndBLength: 100 }), params, params).pipeFittingEndALength).toBe(100);
    const other = { height: 110, pipeFittingEndBLength: 60 };
    expect(pipeFittingMcpUpdatePatch(start({ pipeFittingAngle: 180, pipeFittingEndALength: 100, pipeFittingEndBLength: 60 }), other, other).pipeFittingEndALength).toBeCloseTo(60, 1);
  });

  it("reaches both sizes, or an end stands at its limit, for elbows of all kinds", () => {
    let seed = 7;
    const random = (from: number, to: number) => { seed = (seed * 16807) % 2147483647; return Math.round((from + (seed / 2147483647) * (to - from)) * 100) / 100; };
    const missed: string[] = [];
    for (let i = 0; i < 1500; i += 1) {
      const fields: PipeFittingFields = {
        pipeFittingAngle: random(15, 180), pipeFittingEndADiameter: random(12, 110), pipeFittingEndBDiameter: random(12, 110),
        pipeFittingEndALength: random(15, 90), pipeFittingEndBLength: random(15, 90),
        pipeFittingEndAConnection: random(0, 1) < 0.5 ? "socket" : "spigot", pipeFittingEndBConnection: random(0, 1) < 0.5 ? "socket" : "spigot",
        ...(random(0, 1) < 0.5 ? { pipeFittingEndACentre: random(100, 400) } : {}), ...(random(0, 1) < 0.5 ? { pipeFittingEndBCentre: random(100, 400) } : {}),
      };
      const shape = start(fields);
      const wanted = { width: Math.round(shape.width! * random(0.95, 1.2) * 100) / 100, height: Math.round(shape.height * random(0.95, 1.2) * 100) / 100 };
      // A size that is there already is no request.
      if (Math.abs(wanted.height - shape.height) < 0.01) continue;
      const got = pipeFittingSizedPatch(shape, wanted);
      const plan = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...got }));
      expect([plan.width, plan.height]).toEqual([got.width, got.height]);
      const atLimit = [plan.ends.a, plan.ends.b].some((end) => end.length + end.straight <= 5.001 || end.length + end.straight >= 199.99) || plan.bendRadius <= plan.limits.minBendRadius + 0.001 || plan.bendRadius >= plan.limits.maxBendRadius - 0.001;
      if (!atLimit && Math.abs(got.height! - wanted.height) > 0.05) missed.push(`height ${JSON.stringify({ ...fields, wanted, got: [got.width, got.height] })}`);
      // Where the width alone makes it higher than asked for, end B sets both: then the height counts.
      const wide = pipeFittingPlan(pipeFittingFieldsOf({ ...shape, ...pipeFittingSizedPatch(shape, { width: wanted.width }) }));
      // The body itself can be wider than asked for, and end A alone may have to be longer than it can be.
      const canBoth = Math.abs(wide.width - wanted.width) < 0.05 && wide.height < wanted.height && (wide.ends.a.straight > 0 || wide.ends.a.length + wide.yOffset + wanted.height - wide.height < 200);
      if (!atLimit && canBoth && Math.abs(got.width! - wanted.width) > 0.05) missed.push(`width ${JSON.stringify({ ...fields, wanted, got: [got.width, got.height] })}`);
    }
    expect(missed.length, missed.slice(0, 4).join("\n")).toBe(0);
  });

  it("keeps the socket depth of an end with a straight piece until that is used up", () => {
    const shape = start({ pipeFittingEndACentre: 200 });
    expect(pipeFittingSizedPatch(shape, { height: shape.height - 50 })).toMatchObject({ pipeFittingEndALength: 25, pipeFittingEndACentre: 150 });
    const least = pipeFittingSizedPatch(shape, { height: 1 });
    expect(least.pipeFittingEndALength).toBe(5);
    expect(least.pipeFittingEndACentre).toBeUndefined();
  });
});

describe("saving, defaults and the AI bridge", () => {
  it("keeps the angle and the distances in a file and as defaults", async () => {
    const base = fitting({ pipeFittingAngle: 180 });
    const shape = { ...base, ...pipeFittingResolvedPatch(base, { pipeFittingEndACentre: 304.8 }) };
    const file = await exportLylProject({ projectName: "U", shapes: [shape], selectedIds: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, assets: [] });
    const back = (await importLylProject(file)).shapes[0];
    expect(back).toMatchObject({ pipeFittingAngle: 180, pipeFittingEndACentre: 304.8, height: shape.height });
    expect(shapeDefaultsFromShape(shape, {})).toMatchObject({ pipeFittingAngle: 180, pipeFittingEndACentre: 304.8 });
  });

  it("takes, reports and refuses the distances", () => {
    const shape = fitting();
    const patch = pipeFittingMcpUpdatePatch(shape, { pipeFittingEndACentre: 304.8, pipeFittingAngle: 180 }, { pipeFittingEndACentre: 304.8, pipeFittingAngle: 180 });
    expect(mcpShapeSummary({ ...shape, ...patch }).settings).toMatchObject({ pipeFittingAngle: 180, pipeFittingEndACentre: 304.8 });
    const sized = pipeFittingMcpUpdatePatch({ ...shape, ...patch }, { width: 200, height: 400 }, { width: 200, height: 400 });
    expect(sized.width).toBeCloseTo(200, 1);
    expect(sized.height).toBeCloseTo(400, 1);
    expect(() => validatePipeFittingMcpParams({ pipeFittingType: "tee", pipeFittingEndACentre: 100 })).toThrow(/only available on elbow/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingEndBCentre: "x" })).toThrow(/number/);
    expect(() => validatePipeFittingMcpParams({ pipeFittingAngle: 181 })).toThrow(/15 and 180/);
  });
});

describe("test rings", () => {
  it("one ring for ends that are alike, else one each, with the ends' own diameters", () => {
    expect(pipeTestRings({})).toHaveLength(1);
    expect(pipeTestRings({})[0].ends).toEqual(["a", "b"]);
    const rings = pipeTestRings({ pipeFittingType: "tee", pipeFittingEndBDiameter: 40, pipeFittingEndCDiameter: 40, pipeFittingEndCConnection: "spigot", pipeFittingEndCLength: 5 });
    expect(rings.map((ring) => ring.ends.join())).toEqual(["a", "b", "c"]);
    expect(rings[1]).toMatchObject({ height: PIPE_TEST_RING_HEIGHT });
    expect(rings[1].innerDiameter).toBeCloseTo(40.4, 6);
    expect(rings[2].outerDiameter).toBeCloseTo(39.6, 6);
    expect(rings[2].height).toBe(5);
  });

  it("makes tubes of that size, side by side on the plate", () => {
    const single = pipeTestRingsShape(fitting());
    expect(single).toMatchObject({ kind: "tube", height: 8 });
    expect(single.width).toBeCloseTo(55.2, 4);
    expect(single.bevel).toBeCloseTo(2.4, 4);
    for (const fields of [{ pipeFittingEndADiameter: 400, pipeFittingEndBDiameter: 5, pipeFittingWall: 0.8 }, { pipeFittingEndADiameter: 100, pipeFittingEndBDiameter: 60, pipeFittingWall: 12 }]) {
      const bundle = pipeTestRingsShape(fitting(fields));
      expect(bundle.groupOperation).toBe("bundle");
      const [a, b] = bundle.groupedShapes!;
      expect(a.width).toBeCloseTo(fields.pipeFittingEndADiameter + 0.4 + 2 * fields.pipeFittingWall, 4);
      expect(b.width).toBeCloseTo(fields.pipeFittingEndBDiameter + 0.4 + 2 * fields.pipeFittingWall, 4);
      expect(b.bevel).toBeCloseTo(fields.pipeFittingWall, 4);
      expect((b.x - b.width! / 2) - (a.x + a.width! / 2)).toBeCloseTo(5, 3);
    }
  });
});
