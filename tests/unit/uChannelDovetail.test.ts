import { describe, expect, it } from "vitest";
import {
  bentTubeCadSweepPieces,
  bentTubeNaturalDimensions,
  bentTubeParameterPatch,
  bentTubeSettings,
  bentTubeStretched,
  buildBentTubeMesh,
  createBentTubeGeometry,
  normalizedBentTubeFields,
  type BentTubeShapeFields,
} from "@/lib/bentTubeGeometry";
import { uChannelLidFields } from "@/lib/bentTubeLid";
import { meshIsClosed } from "@/lib/meshSeams";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  assertMcpChannelDovetailResult,
  channelDovetailPlan,
  DEFAULT_CHANNEL_DOVETAIL_GAP,
  normalizeChannelDovetailGap,
  validateChannelDovetailMcpParams,
} from "@/lib/uChannelDovetail";
import type { WorkplaneShape } from "@/types/layerling";

const straight = (length: number) => [{ length, bendAngle: 0, bendRadius: 10, roll: 0 }];
const bent = (first: number, last: number) => [
  { length: first, bendAngle: 60, bendRadius: 30, roll: 0 },
  { length: last, bendAngle: 0, bendRadius: 10, roll: 0 },
];
const channel = (fields: BentTubeShapeFields): BentTubeShapeFields => ({
  bentTubeProfile: "uChannel", bentTubeSize: 11, bentTubeProfileWidth: 18, bentTubeWall: 1.5, bentTubeQuality: 48,
  bentTubeSegments: straight(50), ...fields,
});
const planOf = (fields: BentTubeShapeFields) => channelDovetailPlan(bentTubeSettings(channel(fields)));

/** Edges without exactly one partner running the other way: none on a closed mesh. */
function openEdges(fields: BentTubeShapeFields) {
  const geometry = createBentTubeGeometry(fields);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const key = (i: number) => {
    const v = index ? index.getX(i) : i;
    return [position.getX(v), position.getY(v), position.getZ(v)].map((value) => Math.round(value * 1e4)).join(",");
  };
  const edges = new Map<string, number>();
  for (let i = 0; i < count; i += 3) {
    const corners = [key(i), key(i + 1), key(i + 2)];
    if (new Set(corners).size < 3) continue;
    corners.forEach((from, at) => {
      const to = corners[(at + 1) % 3];
      const [name, step] = from < to ? [`${from}|${to}`, 1] : [`${to}|${from}`, -1];
      edges.set(name, (edges.get(name) ?? 0) + step);
    });
  }
  geometry.dispose();
  return [...edges.values()].filter((sum) => sum !== 0).length;
}

describe("U channel dovetail ends", () => {
  it("leaves a channel without them as it was", () => {
    expect(planOf({}).mode).toBe("none");
    expect(normalizedBentTubeFields(channel({})).channelDovetail).toBeUndefined();
    expect(bentTubeCadSweepPieces(bentTubeSettings(channel({}))).some((piece) => piece.kind === "faces")).toBe(false);
  });

  it("leaves no slit where the ends meet or a bend follows, a few hundred thousandths of a millimetre too long", () => {
    for (const over of [0.000005, 0.00005, 0.00008, 0.0001, 0.0002]) {
      for (const [channelDovetail, bentTubeSegments, bentTubeWall] of [
        ["both", straight(21.5 + over), 3], ["both", straight(41.5 + over), 1.5], ["start", straight(25.5 + over), 1.5],
        ["both", bent(15.5 + over, 6 + over), 3], ["start", bent(15.5 + over, 20), 3], ["end", bent(20, 6 + over), 3],
      ] as const) {
        const fields = channel({ channelDovetail, bentTubeSegments: [...bentTubeSegments], bentTubeWall });
        expect(planOf(fields).mode, JSON.stringify(fields)).toBe(channelDovetail);
        expect(meshIsClosed(buildBentTubeMesh(bentTubeSettings(fields)).indices), JSON.stringify(fields)).toBe(true);
      }
    }
  });

  it("closes the mesh at every end, length and size", () => {
    for (const channelDovetail of ["start", "end", "both"] as const) {
      for (const bentTubeSegments of [straight(27.5), straight(80), bent(20, 12)]) {
        for (const size of [{}, { bentTubeSize: 4, bentTubeProfileWidth: 14.4 }, { bentTubeSize: 30, bentTubeProfileWidth: 40, bentTubeWall: 3.5 }]) {
          const fields = channel({ channelDovetail, bentTubeSegments, ...size });
          expect(planOf(fields).mode, JSON.stringify(fields)).toBe(channelDovetail);
          expect(openEdges(fields), JSON.stringify(fields)).toBe(0);
        }
      }
    }
  });

  it("closes a channel no longer than its one end piece", () => {
    for (const bentTubeWall of [1.5, 3]) for (const [channelDovetail, shortest] of [["start", 15.5], ["end", 6]] as const) {
      const from = shortest + (bentTubeWall < 3 ? 3 : 0);
      for (const length of [from, from + 2, from + 6.9, from + 7, from + 7.5]) {
        const fields = channel({ channelDovetail, bentTubeWall, bentTubeSegments: straight(length) });
        expect(planOf(fields).mode, `${channelDovetail} ${bentTubeWall} ${length}`).toBe(channelDovetail);
        expect(openEdges(fields), `${channelDovetail} ${bentTubeWall} ${length}`).toBe(0);
      }
    }
  });

  it("runs every edge once each way after any bend and roll, as the boolean kernel needs", () => {
    const refused: string[] = [];
    for (const channelDovetail of ["start", "end", "both"] as const) for (const bendAngle of [15, 90, -60]) for (const roll of [0, 10, 30, 45, 133]) {
      const fields = channel({ channelDovetail, bentTubeSegments: [{ length: 30, bendAngle, bendRadius: 25, roll }, { length: 30, bendAngle: 0, bendRadius: 10, roll: 0 }] });
      if (!meshIsClosed(buildBentTubeMesh(bentTubeSettings(fields)).indices)) refused.push(`${channelDovetail} ${bendAngle} ${roll}`);
    }
    expect(refused).toEqual([]);
  });

  it("needs a wide and high enough channel and a straight run", () => {
    expect(planOf({ channelDovetail: "both", bentTubeSegments: straight(27.5) }).mode).toBe("both");
    expect(planOf({ channelDovetail: "both", bentTubeSegments: straight(27.4) }).mode).toBe("none");
    expect(planOf({ channelDovetail: "start", bentTubeSegments: straight(18.4) })).toMatchObject({ mode: "none", canStart: false, canEnd: true });
    expect(planOf({ channelDovetail: "end", bentTubeProfileWidth: 14.3 })).toMatchObject({ mode: "none", wideEnough: false, minWidth: 14.4 });
    expect(planOf({ channelDovetail: "end", bentTubeSize: 3.9 })).toMatchObject({ mode: "none", highEnough: false, minHeight: 4 });
    // A last segment with a bend has no straight end.
    expect(planOf({ channelDovetail: "end", bentTubeSegments: [{ length: 50, bendAngle: 40, bendRadius: 30, roll: 0 }] })).toMatchObject({ mode: "none", canStart: true, canEnd: false });
  });

  it("is for a U channel only, and not for its lid", () => {
    expect(planOf({ channelDovetail: "both", bentTubeProfile: "rectangle" }).eligible).toBe(false);
    const shape = { id: "c", kind: "bentTube", ...channel({ channelDovetail: "both" }) } as unknown as WorkplaneShape;
    const lid = uChannelLidFields(shape, 0.2);
    expect(lid.channelDovetail).toBeUndefined();
    expect(lid.channelDovetailGap).toBeUndefined();
    expect(lid.bentTubeSegments).toHaveLength(1);
  });

  it("changes only the socket with the gap", () => {
    const pieces = (channelDovetail: "start" | "end", channelDovetailGap: number) =>
      JSON.stringify(bentTubeCadSweepPieces(bentTubeSettings(channel({ channelDovetail, channelDovetailGap }))));
    expect(pieces("end", 0)).toBe(pieces("end", 0.3));
    expect(pieces("start", 0)).not.toBe(pieces("start", 0.3));
    expect(normalizeChannelDovetailGap(undefined)).toBe(DEFAULT_CHANNEL_DOVETAIL_GAP);
    expect(normalizeChannelDovetailGap(0)).toBe(0);
    expect(normalizeChannelDovetailGap(5)).toBe(0.3);
  });

  it("comes with the saved defaults of the kind and is told as built", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "bentTube")!;
    const shape = makeShapeFromAsset(asset, undefined, { ...channel({ channelDovetail: "both", channelDovetailGap: 0.2 }) } as never) as WorkplaneShape;
    expect(shape).toMatchObject({ channelDovetail: "both", channelDovetailGap: 0.2 });
    const told = JSON.stringify(mcpShapeSummary({ ...shape, bentTubeSegments: straight(50) } as WorkplaneShape));
    expect(told).toContain('"channelDovetail":"both"');
    const short = JSON.stringify(mcpShapeSummary({ ...shape, bentTubeSegments: straight(20) } as WorkplaneShape));
    expect(short).not.toContain("channelDovetail");
  });

  it("refuses an MCP call that cannot be built", () => {
    expect(() => validateChannelDovetailMcpParams({ channelDovetail: "left" })).toThrow(/none, start, end, both/);
    expect(() => validateChannelDovetailMcpParams({ channelDovetailGap: 0.5 })).toThrow(/0.3/);
    const check = (fields: BentTubeShapeFields, params: Record<string, unknown>, before?: BentTubeShapeFields) =>
      () => assertMcpChannelDovetailResult(before ? planOf(before) : null, planOf(fields), params);
    expect(check({ channelDovetail: "both" }, { channelDovetail: "both" })).not.toThrow();
    expect(check({ channelDovetail: "both", bentTubeProfile: "round" }, { channelDovetail: "both" })).toThrow(/uChannel/);
    expect(check({ channelDovetail: "end", bentTubeProfileWidth: 12 }, { channelDovetail: "end" })).toThrow(/14.4/);
    expect(check({ channelDovetail: "both", bentTubeSegments: straight(20) }, { channelDovetail: "both" })).toThrow(/27.5/);
    // Shortening a channel that has them is refused too, not silently without them.
    expect(check({ channelDovetail: "both", bentTubeSegments: straight(20) }, { bentTubeSegments: [] }, { channelDovetail: "both" })).toThrow(/18.5/);
    expect(check({ channelDovetail: "end", channelDovetailGap: 0.2 }, { channelDovetail: "end", channelDovetailGap: 0.2 })).toThrow(/socket/);
  });

  it("keeps the start where it is when a tail comes on, also on a channel standing on its end", () => {
    const placed = (over: object) => {
      const fields = channel({});
      return { ...fields, ...bentTubeNaturalDimensions(fields), x: 5, z: 7, elevation: 40, ...over };
    };
    expect(bentTubeParameterPatch(placed({}), { channelDovetail: "end" })).toMatchObject({ x: 10, z: 7, elevation: 40, width: 60 });
    const upright = bentTubeParameterPatch(placed({ rotationZ: 90 }), { channelDovetail: "end" });
    expect(upright.x).toBeCloseTo(5, 6);
    // The box is 11 high before it is turned; its middle goes up by half the tail, and its start stays.
    expect(upright.elevation).toBeCloseTo(45, 6);
  });

  it("knows when it was pulled from its own size", () => {
    const fields = channel({ channelDovetail: "both" });
    const natural = { ...fields, ...bentTubeNaturalDimensions(fields) };
    expect(bentTubeStretched(natural)).toBe(false);
    expect(bentTubeStretched({ ...natural, width: natural.width + 1 })).toBe(true);
  });
});
