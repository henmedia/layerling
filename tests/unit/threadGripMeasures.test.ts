import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { createThreadGeometry, threadFootprintPatch, threadGripFields, threadNaturalFootprint, threadNaturalHeight, threadSettings, threadSizeById, type ThreadShapeFields } from "@/lib/threadGeometry";

/* Wing and star knob with measures of their own (Discussion #2498): the thread stays, the grip changes. */

function geometry(fields: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  return createThreadGeometry({ ...fields, width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) });
}

/** Open edges and flat triangles turned against their level. */
function faults(fields: ThreadShapeFields) {
  const p = geometry(fields).getAttribute("position").array as Float32Array;
  const key = (at: number) => `${p[at]},${p[at + 1]},${p[at + 2]}`;
  const edges = new Map<string, number>();
  const levels = new Map<number, number[]>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let side = 0; side < 3; side += 1) {
      const edge = `${corners[side]}|${corners[(side + 1) % 3]}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
    if (p[at + 1] !== p[at + 4] || p[at + 4] !== p[at + 7]) continue;
    const twice = (p[at + 5] - p[at + 2]) * (p[at + 6] - p[at]) - (p[at + 3] - p[at]) * (p[at + 8] - p[at + 2]);
    if (Math.abs(twice) > 1e-9) levels.set(p[at + 1], [...(levels.get(p[at + 1]) ?? []), twice]);
  }
  let open = 0;
  for (const [edge, count] of edges) {
    const [from, to] = edge.split("|");
    if (count !== (edges.get(`${to}|${from}`) ?? 0)) open += 1;
  }
  let turned = 0;
  for (const areas of levels.values()) {
    const net = Math.sign(areas.reduce((total, area) => total + area, 0));
    turned += areas.filter((area) => Math.sign(area) !== net).length;
  }
  return { open, turned };
}

describe("measures of wings and star knobs", () => {
  const extremes = [0, 1e4];
  const bodies: ThreadShapeFields[] = [];
  for (const size of ["M3", "M6", "M20"]) {
    const spec = threadSizeById(size)!;
    const thread = { threadDiameter: spec.diameter, threadPitch: spec.pitch };
    for (const collar of [0, 2]) {
      for (const threadRole of ["nut", "screw"] as const) {
        const across = (value: number) => (threadRole === "nut" ? { threadNutSize: value } : { threadHeadDiameter: value });
        for (const sizeAt of extremes) {
          for (const width of extremes) bodies.push({ ...thread, threadRole, threadHead: "wing", threadCollarHeight: collar, ...across(sizeAt), threadWingWidth: width });
          for (const lobes of [3, 6, 12]) {
            for (const notch of extremes) {
              bodies.push({ ...thread, threadRole, threadHead: "knob", threadCollarHeight: collar, ...across(sizeAt), threadKnobLobes: lobes, threadKnobNotch: notch });
              if (threadRole === "screw") bodies.push({ ...thread, threadRole, threadHead: "knob", threadDrive: "hex", threadCollarHeight: collar, threadHeadDiameter: sizeAt, threadKnobLobes: lobes, threadKnobNotch: notch });
            }
          }
        }
      }
    }
  }

  it(`stay closed with no turned triangles across their ranges (${bodies.length} bodies)`, () => {
    const broken = bodies.map((fields) => ({ fields, ...faults(fields) })).filter((entry) => entry.open > 0 || entry.turned > 0);
    expect(broken).toEqual([]);
  }, 120_000);

  it("keep the thread and change only the grip", () => {
    const nut = { threadRole: "nut" as const, threadHead: "wing" as const };
    const wide = threadNaturalFootprint(threadSettings(nut));
    const small = threadNaturalFootprint(threadSettings({ ...nut, threadNutSize: 14 }));
    expect(wide.width).toBeCloseTo(30);
    expect(small.width).toBeCloseTo(14);
    expect(threadSettings({ ...nut, threadNutSize: 14 }).diameter).toBe(6);
  });

  it("stay unset when they are the standard ones", () => {
    const head = { role: "nut" as const, head: "knob" as const, diameter: 6, pitch: 1, headDiameter: 10 };
    expect(threadGripFields({ threadNutSize: 30, threadKnobLobes: 6, threadKnobNotch: 12 }, head)).toEqual({
      threadNutSize: undefined,
      threadWingWidth: undefined,
      threadKnobLobes: undefined,
      threadKnobNotch: undefined,
    });
  });

  it("grow with a pull at the handles", () => {
    const shape = { threadRole: "nut" as const, threadHead: "knob" as const, threadNutSize: 18, threadKnobNotch: 5 };
    const natural = threadNaturalFootprint(threadSettings(shape));
    const pulled = threadFootprintPatch({ ...shape, width: natural.width * 2, depth: natural.depth * 2 });
    expect(pulled.threadDiameter).toBeCloseTo(12);
    expect(pulled.threadNutSize).toBeCloseTo(36);
    expect(pulled.threadKnobNotch).toBeCloseTo(10);
    expect(pulled.width).toBeCloseTo(natural.width * 2, 3);
  });

  it("keep the notches outside a wider chamfer at the bottom of the bore", () => {
    for (const diameter of [2, 3, 6, 12]) {
      for (const threadTaper of [false, true]) {
        for (const low of [0.8, 1.5, 100]) {
          for (const threadNutSize of [0, 1e4]) {
            const fields = { threadRole: "nut" as const, threadHead: "knob" as const, threadDiameter: diameter, threadChamfer: 0, threadChamferBottom: low, threadTaper, threadNutSize, threadKnobNotch: 1e4 };
            expect({ fields, ...faults(fields) }).toEqual({ fields, open: 0, turned: 0 });
          }
        }
      }
    }
  }, 120_000);

  it("keep a collar within the notches of a very small star knob screw", () => {
    for (const diameter of [1, 1.4, 1.6, 1.66, 1.7, 2]) {
      const fields = { threadRole: "screw" as const, threadHead: "knob" as const, threadDiameter: diameter, threadHeadDiameter: 1e-3, threadKnobLobes: 3, threadKnobNotch: 1e4, threadCollarHeight: 2 };
      expect({ fields, ...faults(fields) }).toEqual({ fields, open: 0, turned: 0 });
    }
  });

  it("open again from a project file at their largest", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "thread")!;
    const largest = { threadRole: "nut" as const, threadHead: "knob" as const, threadDiameter: 160, threadNutSize: 1280, threadCollarHeight: 640, threadCollarDiameter: 900 };
    // With the body's own footprint, or the thread would be read as pulled down to the box of a fresh one.
    const settings = threadSettings(largest);
    const natural = { ...threadNaturalFootprint(settings), height: threadNaturalHeight(settings) };
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset), ...largest, width: natural.width, depth: natural.depth, height: natural.height });
    const exported = await exportLylProject({
      projectId: "grips", projectName: "Grips", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])],
      historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    expect((await importLylProject(exported)).shapes[0]).toMatchObject(largest);
    expect(normalizeShapeCustomizations({ thread: largest }).thread).toMatchObject({ threadNutSize: 1280, threadCollarDiameter: 900 });
  });
});
