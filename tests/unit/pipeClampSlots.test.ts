import { describe, expect, it } from "vitest";
import {
  PIPE_CLAMP_SLOT_END_MARGIN,
  PIPE_CLAMP_SLOT_MIN_BAND,
  createPipeClampGeometry,
  pipeClampBoreSegments,
  pipeClampMesh,
  pipeClampPlan,
  type PipeClampFields,
} from "@/lib/pipeClamp";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

/* Flexible slots in the bore of the pipe clamp (Discussion #2725). */

const SLOTTED: PipeClampFields = { pipeClampDiameter: 60, pipeClampWall: 5, pipeClampSlots: true };

function directedEdgesUnmatched(fields: PipeClampFields) {
  const { mesh } = pipeClampMesh(fields, 64);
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

describe("pipe clamp flexible slots: the plan", () => {
  it("has none by default and takes the asked measures within what the wall allows", () => {
    expect(pipeClampPlan({}).slots).toBeNull();
    const slotted = pipeClampPlan({ ...SLOTTED, pipeClampSlotWidth: 2, pipeClampSlotPitch: 5, pipeClampSlotDepth: 3 });
    expect(slotted.slots).toEqual({ width: 2, pitch: 5, depth: 3 });
    // The outer band is never cut, not even by the corners of a wide slot's flat bottom (Antigravity round 1).
    for (const [diameter, wall, width] of [[60, 5, 1.5], [15, 1.6, 6], [12, 1.6, 4.88], [200, 20, 6]] as const) {
      const plan = pipeClampPlan({ pipeClampDiameter: diameter, pipeClampPlay: 0, pipeClampWall: wall, pipeClampSlots: true, pipeClampSlotWidth: width, pipeClampSlotDepth: 30 });
      if (!plan.slots) continue;
      expect(plan.rOut - Math.hypot(plan.rIn + plan.slots.depth, plan.slots.width / 2)).toBeGreaterThanOrEqual(PIPE_CLAMP_SLOT_MIN_BAND - 1e-9);
    }
    // Two slots never touch: the pitch is at least the width plus a finger.
    expect(pipeClampPlan({ ...SLOTTED, pipeClampSlotWidth: 3, pipeClampSlotPitch: 2 }).slots!.pitch).toBeGreaterThanOrEqual(4);
    // Nonsense falls back to the defaults.
    expect(pipeClampPlan({ ...SLOTTED, pipeClampSlotWidth: Number.NaN }).slots!.width).toBe(1.5);
  });

  it("builds slots at exactly the wall its hint asks for, even where the rounding is on the edge (Antigravity round 2)", () => {
    for (const [diameter, width, wall] of [[4, 1.4, 1.7], [5.5, 1.6, 1.7], [13.2, 4.8, 2], [28.9, 6, 1.9]] as const) {
      const fields = { pipeClampDiameter: diameter, pipeClampPlay: 0, pipeClampSlots: true, pipeClampSlotWidth: width };
      expect(pipeClampPlan({ ...fields, pipeClampWall: wall }).slotMinWall).toBeLessThanOrEqual(wall + 1e-9);
      expect(pipeClampPlan({ ...fields, pipeClampWall: wall }).slots, `d ${diameter}`).not.toBeNull();
    }
  });

  it("is off for a wall too thin for an outer band and for a clamp for two pipes", () => {
    expect(pipeClampPlan({ ...SLOTTED, pipeClampWall: 1.2 }).slots).toBeNull();
    expect(pipeClampPlan({ ...SLOTTED, pipeClampWall: 1.7 }).slots).not.toBeNull();
    expect(pipeClampPlan({ ...SLOTTED, pipeClampWall: 1.2 }).slotMinWall).toBe(1.7);
    expect(pipeClampPlan({ ...SLOTTED, pipeClampDiameter2: 30 }).slots).toBeNull();
    // The box does not change: the slots only take material out of the wall.
    const plain = pipeClampPlan({ ...SLOTTED, pipeClampSlots: false });
    const slotted = pipeClampPlan(SLOTTED);
    expect([slotted.width, slotted.depth, slotted.height]).toEqual([plain.width, plain.depth, plain.height]);
  });
});

describe("pipe clamp flexible slots: the bore outline", () => {
  const plan = pipeClampPlan(SLOTTED);
  const point = (segment: ReturnType<typeof pipeClampBoreSegments>[number], end: "from" | "to"): [number, number] =>
    segment.kind === "line" ? segment[end] : [plan.rIn * Math.cos(segment[end]), plan.rIn * Math.sin(segment[end])];

  for (const [label, from, to] of [["half ring, rising", 0.5 * Math.PI, 1.5 * Math.PI], ["gap arc, falling", 1.4 * Math.PI, -0.4 * Math.PI]] as const) {
    it(`is one closed chain of arcs and straight sides (${label})`, () => {
      const segments = pipeClampBoreSegments(plan, from, to);
      expect(segments.filter((s) => s.kind === "line").length).toBeGreaterThan(0);
      expect(segments.filter((s) => s.kind === "line").length % 3).toBe(0);
      for (let i = 1; i < segments.length; i += 1) {
        const a = point(segments[i - 1], "to");
        const b = point(segments[i], "from");
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-6);
      }
      const first = point(segments[0], "from");
      const last = point(segments[segments.length - 1], "to");
      expect(Math.hypot(first[0] - plan.rIn * Math.cos(from), first[1] - plan.rIn * Math.sin(from))).toBeLessThan(1e-6);
      expect(Math.hypot(last[0] - plan.rIn * Math.cos(to), last[1] - plan.rIn * Math.sin(to))).toBeLessThan(1e-6);
    });

    it(`keeps the end margin and the finger between slots (${label})`, () => {
      const segments = pipeClampBoreSegments(plan, from, to);
      const arcs = segments.filter((s): s is Extract<typeof s, { kind: "arc" }> => s.kind === "arc");
      expect(arcs.length).toBeGreaterThan(2);
      expect(plan.rIn * Math.abs(arcs[0].to - arcs[0].from)).toBeGreaterThanOrEqual(PIPE_CLAMP_SLOT_END_MARGIN - 1e-3);
      const lastArc = arcs[arcs.length - 1];
      expect(plan.rIn * Math.abs(lastArc.to - lastArc.from)).toBeGreaterThanOrEqual(PIPE_CLAMP_SLOT_END_MARGIN - 1e-3);
      for (const arc of arcs) expect(plan.rIn * Math.abs(arc.to - arc.from)).toBeGreaterThan(0.9);
    });
  }

  it("is one plain arc without slots and where the bore is too short for one", () => {
    expect(pipeClampBoreSegments(pipeClampPlan({}), 0, Math.PI)).toEqual([{ kind: "arc", from: 0, to: Math.PI }]);
    expect(pipeClampBoreSegments(plan, 0, 0.01)).toHaveLength(1);
  });
});

describe("pipe clamp flexible slots: the display body", () => {
  const modes: Array<[string, PipeClampFields]> = [
    ["one piece", {}],
    ["two halves", { pipeClampParts: "twoHalves" }],
    ["wall strap", { pipeClampParts: "strap" }],
    ["wall strap, one ear", { pipeClampParts: "strap", pipeClampSingleEar: true }],
    ["two rows of screws", { pipeClampScrewRows: 2, height: 40 }],
  ];
  for (const [label, extra] of modes) {
    it(`is a closed solid with less material than the plain clamp (${label})`, () => {
      const plain = directedEdgesUnmatched({ ...SLOTTED, ...extra, pipeClampSlots: false });
      const slotted = directedEdgesUnmatched({ ...SLOTTED, ...extra });
      expect(slotted.unmatched).toBe(0);
      expect(plain.unmatched).toBe(0);
      expect(slotted.volume).toBeLessThan(plain.volume);
      // Count the slots the plan builds and compare what they take out with their cross-section along the width.
      const plan = pipeClampPlan({ ...SLOTTED, ...extra });
      const slots = (parts: PipeClampFields["pipeClampParts"]) => {
        const turns: Array<[number, number]> = parts === "strap" ? [[0.5 * Math.PI, 1.5 * Math.PI]] : parts === "twoHalves"
          ? [[Math.atan2(Math.sqrt(plan.rIn ** 2 - plan.halfGap ** 2), plan.halfGap), -Math.atan2(Math.sqrt(plan.rIn ** 2 - plan.halfGap ** 2), plan.halfGap)], [Math.PI - Math.atan2(Math.sqrt(plan.rIn ** 2 - plan.halfGap ** 2), plan.halfGap), Math.PI + Math.atan2(Math.sqrt(plan.rIn ** 2 - plan.halfGap ** 2), plan.halfGap)]]
          : [[1.5 * Math.PI - Math.asin(plan.halfGap / plan.rIn) + 0, -0.5 * Math.PI + Math.asin(plan.halfGap / plan.rIn)]];
        return turns.reduce((sum, [from, to]) => sum + pipeClampBoreSegments(plan, from, to).filter((s) => s.kind === "line").length / 3, 0);
      };
      const count = slots(plan.parts);
      expect(count).toBeGreaterThan(10);
      const taken = plain.volume - slotted.volume;
      const expected = count * plan.slots!.width * plan.slots!.depth * plan.height;
      expect(taken).toBeGreaterThan(expected * 0.9);
      expect(taken).toBeLessThan(expected * 1.15);
    });
  }

  it("builds through the geometry entry point and sits on the print bed", () => {
    const geometry = createPipeClampGeometry({ ...SLOTTED, pipeClampDiameter: 80, pipeClampSlotWidth: 1.2, pipeClampSlotPitch: 3 }, 64);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.y).toBeCloseTo(0, 5);
    geometry.dispose();
  });
});

describe("pipe clamp flexible slots: settings, saving and MCP", () => {
  it("are known to MCP for the pipe clamp only", () => {
    for (const key of ["pipeClampSlots", "pipeClampSlotWidth", "pipeClampSlotPitch", "pipeClampSlotDepth"]) {
      expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).toContain(key);
      expect(settingKinds[key as keyof typeof settingKinds]).toEqual(["pipeClamp"]);
    }
  });

  it("survive saving to a .lyl file and opening it again", async () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const shape = canonicalizeShape({
      ...makeShapeFromAsset(asset, 0, 0, 1),
      pipeClampSlots: true,
      pipeClampSlotWidth: 2.2,
      pipeClampSlotPitch: 6,
      pipeClampSlotDepth: 1.8,
    });
    expect(shape.pipeClampSlots).toBe(true);
    const pack = await exportLylProject({
      projectId: "p-slots",
      projectName: "Slots test",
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
    const parsed = await importLylProject(pack);
    expect(parsed.shapes[0].pipeClampSlots).toBe(true);
    expect(parsed.shapes[0].pipeClampSlotWidth).toBe(2.2);
    expect(parsed.shapes[0].pipeClampSlotPitch).toBe(6);
    expect(parsed.shapes[0].pipeClampSlotDepth).toBe(1.8);
    expect(workplaneShapesEqual(shape, parsed.shapes[0])).toBe(true);
    expect(workplaneShapesEqual(shape, { ...shape, pipeClampSlotDepth: 2 })).toBe(false);
  });

  it("a new clamp starts with every slot setting written down", () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const shape = makeShapeFromAsset(asset, 0, 0, 1);
    expect([shape.pipeClampSlots, shape.pipeClampSlotWidth, shape.pipeClampSlotPitch, shape.pipeClampSlotDepth]).toEqual([false, 1.5, 4, 2.5]);
  });
});

describe("pipe clamp flexible slots: scaling by percent", () => {
  it("grows the slots with the clamp, and leaves them alone while they are off", () => {
    const asset = toolbarShapeAssets.find((item) => item.id === "pipeClamp")!;
    const base = canonicalizeShape({ ...makeShapeFromAsset(asset, 0, 0, 1), pipeClampDiameter: 40, pipeClampWall: 5 });
    const on = scaleShapesByPercent([{ ...base, pipeClampSlots: true, pipeClampSlotWidth: 1.5, pipeClampSlotPitch: 4, pipeClampSlotDepth: 2 }], 200, "each", () => 1000);
    expect(on.ok).toBe(true);
    if (on.ok) {
      const patch = on.patches[0].patch;
      expect([patch.pipeClampSlotWidth, patch.pipeClampSlotPitch, patch.pipeClampSlotDepth]).toEqual([3, 8, 4]);
    }
    const off = scaleShapesByPercent([base], 200, "each", () => 1000);
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.patches[0].patch.pipeClampSlotWidth).toBeUndefined();
  });
});
