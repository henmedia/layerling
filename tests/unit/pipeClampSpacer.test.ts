import { describe, expect, it } from "vitest";
import { PIPE_CLAMP_SPACER_CLEARANCE, createPipeClampGeometry, pipeClampMesh, pipeClampPlan, type PipeClampFields } from "@/lib/pipeClamp";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import type { WorkplaneShape } from "@/types/layerling";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

/* The wall strap's stand-off plate (Discussion #2730). */

const STRAP: PipeClampFields = { pipeClampParts: "strap" };
const SIDES = 64;

function measured(fields: PipeClampFields) {
  const { mesh } = pipeClampMesh(fields, SIDES);
  mesh.orient();
  const counts = new Map<string, number>();
  const I = mesh.indices;
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e += 1) {
      const key = `${I[t + e]}->${I[t + ((e + 1) % 3)]}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  let unmatched = 0;
  for (const [edge, count] of counts) {
    const [a, b] = edge.split("->");
    if (count !== 1 || counts.get(`${b}->${a}`) !== 1) unmatched += 1;
  }
  return { unmatched, volume: mesh.volume() };
}

function newClamp() {
  return makeShapeFromAsset(toolbarShapeAssets.find((item) => item.id === "pipeClamp")!, 0, 0, 1);
}

describe("pipe clamp stand-off plate: the plan", () => {
  it("is off by default and only ever there for the wall strap", () => {
    expect(pipeClampPlan(STRAP).spacer).toBeNull();
    for (const parts of ["onePiece", "twoHalves"]) {
      const off = pipeClampPlan({ pipeClampParts: parts });
      const on = pipeClampPlan({ pipeClampParts: parts, pipeClampSpacer: true, pipeClampSpacerThickness: 20 });
      expect(on).toEqual(off);
    }
  });

  it("widens the box by the free space and the plate, keeps its depth, and has its holes in line with the ears'", () => {
    const off = pipeClampPlan(STRAP);
    const on = pipeClampPlan({ ...STRAP, pipeClampSpacer: true, pipeClampSpacerThickness: 5 });
    expect(on.width).toBeCloseTo(off.width + PIPE_CLAMP_SPACER_CLEARANCE + 5, 6);
    expect(on.depth).toBe(off.depth);
    expect(on.zShift).toBe(off.zShift);
    expect(on.spacer!.screwZs).toEqual([-on.zScrew, on.zScrew]);
    expect(on.spacer!.zMax - on.spacer!.zMin).toBeCloseTo(on.depth, 3);
    expect(on.spacer!.xFar + on.xShift).toBeCloseTo(on.width / 2, 3);
    const one = pipeClampPlan({ ...STRAP, pipeClampSpacer: true, pipeClampSingleEar: true });
    expect(one.spacer!.screwZs).toEqual([one.zScrew]);
    expect(one.spacer!.zMin).toBe(-one.rOut);
  });

  it("keeps the thickness within its limits and falls back to 3 mm", () => {
    const thickness = (value: unknown) => pipeClampPlan({ ...STRAP, pipeClampSpacer: true, pipeClampSpacerThickness: value as number }).spacer!.thickness;
    expect([thickness(undefined), thickness(Number.NaN), thickness(0), thickness(900)]).toEqual([3, 3, 1, 50]);
  });
});

describe("pipe clamp stand-off plate: the display body", () => {
  const cases: Array<[string, PipeClampFields]> = [
    ["two ears", {}],
    ["one ear", { pipeClampSingleEar: true }],
    ["three rows of screws", { pipeClampScrewRows: 3, height: 60 }],
    ["small pipe with a large screw", { pipeClampDiameter: 4, pipeClampPlay: 0, pipeClampWall: 1.2, pipeClampScrewSize: "M8", height: 20 }],
    ["flexible slots", { pipeClampDiameter: 60, pipeClampWall: 5, pipeClampSlots: true }],
    ["too narrow height", { pipeClampScrewSize: "M8", height: 6 }],
  ];
  for (const [label, extra] of cases) {
    it(`adds a closed plate with its screw holes, in the middle of its box (${label})`, () => {
      const fields = { ...STRAP, ...extra, pipeClampSpacer: true, pipeClampSpacerThickness: 4 };
      const plan = pipeClampPlan(fields);
      const without = measured({ ...fields, pipeClampSpacer: false });
      const withPlate = measured(fields);
      expect(withPlate.unmatched).toBe(0);
      // The holes are polygons of half the circle's sides.
      const holeSides = SIDES / 2;
      const hole = 0.5 * holeSides * (plan.fastener.shaft / 2) ** 2 * Math.sin((2 * Math.PI) / holeSides);
      const area = (plan.spacer!.zMax - plan.spacer!.zMin) * plan.height - plan.screwCount * hole;
      expect(withPlate.volume - without.volume).toBeCloseTo(area * 4, 1);

      const geometry = createPipeClampGeometry(fields, SIDES);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      expect(box.max.x).toBeCloseTo(plan.width / 2, 2);
      expect(box.min.x).toBeCloseTo(-plan.width / 2, 2);
      expect(box.max.z).toBeCloseTo(plan.depth / 2, 2);
      expect(box.min.y).toBeCloseTo(0, 5);
      geometry.dispose();
    });
  }
});

describe("pipe clamp stand-off plate: settings, saving, scaling and MCP", () => {
  it("is known to MCP for the pipe clamp only, and a new clamp has it written down as off", () => {
    for (const key of ["pipeClampSpacer", "pipeClampSpacerThickness"]) {
      expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).toContain(key);
      expect(settingKinds[key as keyof typeof settingKinds]).toEqual(["pipeClamp"]);
    }
    const shape = newClamp();
    expect([shape.pipeClampSpacer, shape.pipeClampSpacerThickness]).toEqual([false, 3]);
  });

  it("survives saving to a .lyl file and opening it again", async () => {
    const shape = canonicalizeShape({ ...newClamp(), pipeClampParts: "strap", pipeClampSpacer: true, pipeClampSpacerThickness: 7.5 });
    expect(shape.width).toBeCloseTo(pipeClampPlan(shape).width, 6);
    const pack = await exportLylProject({
      projectId: "p-spacer",
      projectName: "Spacer test",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const back = (await importLylProject(pack)).shapes[0];
    expect([back.pipeClampSpacer, back.pipeClampSpacerThickness]).toEqual([true, 7.5]);
    expect(workplaneShapesEqual(shape, back)).toBe(true);
    expect(workplaneShapesEqual(shape, { ...shape, pipeClampSpacerThickness: 8 })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, pipeClampSpacer: false })).toBe(false);
  });

  it("scales the plate with the strap by percent, and leaves the thickness alone while it is off", () => {
    const base = canonicalizeShape({ ...newClamp(), pipeClampParts: "strap", pipeClampSpacerThickness: 4 });
    const on = scaleShapesByPercent([canonicalizeShape({ ...base, pipeClampSpacer: true })], 200, "each", () => 1000);
    expect(on.ok).toBe(true);
    if (on.ok) expect(on.patches[0].patch.pipeClampSpacerThickness).toBe(8);
    const off = scaleShapesByPercent([base], 200, "each", () => 1000);
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.patches[0].patch.pipeClampSpacerThickness).toBeUndefined();
    // Kept from a wall strap, but without a say in one piece.
    const onePiece = scaleShapesByPercent([canonicalizeShape({ ...base, pipeClampParts: "onePiece", pipeClampSpacer: true })], 200, "each", () => 1000);
    expect(onePiece.ok).toBe(true);
    if (onePiece.ok) expect(onePiece.patches[0].patch.pipeClampSpacerThickness).toBeUndefined();
  });

  it("keeps a lying clamp's lowest point when the plate changes its box, and leaves one on its base alone (Antigravity, round 1)", () => {
    const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape]).min.y;
    const sized = (base: WorkplaneShape, fields: Partial<WorkplaneShape>) => {
      const plan = pipeClampPlan({ ...base, ...fields });
      return { ...fields, width: plan.width, depth: plan.depth, height: plan.height, size: Math.max(plan.width, plan.depth) };
    };
    for (const turned of [{ rotationZ: 90 }, { rotationX: 90 }, { rotationZ: 90, rotation: 30 }, { rotationZ: -90, rotationX: 20 }]) {
      const base = canonicalizeShape({ ...newClamp(), pipeClampParts: "strap", elevation: 25, ...turned });
      for (const fields of [{ pipeClampSpacer: true }, { pipeClampSpacer: true, pipeClampSpacerThickness: 50 }, { pipeClampDiameter: 40, pipeClampScrewSize: "M8" as const }]) {
        const after = canonicalizeShape({ ...base, ...heightPatchKeepingBase(base, sized(base, fields)) });
        expect(bottom(after), JSON.stringify({ turned, fields })).toBeCloseTo(bottom(base), 2);
      }
    }
    for (const turned of [{}, { rotationZ: 30 }, { rotationX: 180 }]) {
      const base = canonicalizeShape({ ...newClamp(), pipeClampParts: "strap", ...turned });
      expect(heightPatchKeepingBase(base, sized(base, { pipeClampSpacer: true }))).not.toHaveProperty("elevation");
    }
  });
});
