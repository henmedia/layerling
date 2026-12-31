import { describe, expect, it } from "vitest";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { minPulleyTeeth, PULLEY_BELTS, pulleyGrooveForm, TOOTHED_PULLEY_GROOVES, type ToothedPulleyGroove } from "@/lib/pulleyBelts";
import { createPulleyGeometry, MAX_PULLEY_TEETH, pulleyFootprint, pulleyFromSize, pulleyMeasures, pulleyOutsideDiameter, pulleyToothArcs, pulleyToothOutline, type PulleyOutlinePiece } from "@/lib/pulleyGeometry";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Timing belts besides GT2 (HTD 3M, 5M, 8M, T5, AT5): the groove's outline as true arcs and straight flanks, the
 * outside diameters against the makers' tables, and the number of teeth held to what each belt takes.
 */

const BELTS = TOOTHED_PULLEY_GROOVES.filter((groove): groove is Exclude<ToothedPulleyGroove, "gt2"> => groove !== "gt2");
const pulley = (extra: Partial<WorkplaneShape>) => canonicalizeShape({
  id: "p", name: "Pulley", kind: "pulley", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 1, depth: 1, size: 1, height: 1,
  pulleyBeltWidth: 10, pulleyFlange: 1, pulleyFlangeRise: 1.5, pulleyHubHeight: 6, pulleyHubDiameter: 12, centerHoleSize: 5, ...extra,
} as WorkplaneShape);

const ends = (piece: PulleyOutlinePiece) => {
  if (piece.kind === "line") {
    const length = Math.hypot(piece.to.x - piece.from.x, piece.to.z - piece.from.z);
    const way = { x: (piece.to.x - piece.from.x) / length, z: (piece.to.z - piece.from.z) / length };
    return { from: piece.from, to: piece.to, out: way, into: way, length };
  }
  const at = (angle: number) => ({ x: piece.cx + piece.radius * Math.cos(angle), z: piece.cz + piece.radius * Math.sin(angle) });
  const sign = Math.sign(piece.end - piece.start);
  const way = (angle: number) => ({ x: -Math.sin(angle) * sign, z: Math.cos(angle) * sign });
  return { from: at(piece.start), to: at(piece.end), into: way(piece.start), out: way(piece.end), length: Math.abs(piece.end - piece.start) * piece.radius };
};

describe("timing belt pulleys: HTD 3M, 5M, 8M, T5 and AT5", () => {
  it("has the outside diameters of the makers' tables", () => {
    const table: Array<[ToothedPulleyGroove, number, number, number]> = [
      ["gt2", 20, 12.22, 0.01],
      ["htd3", 20, 18.34, 0.01],
      ["htd5", 20, 30.69, 0.01],
      ["htd8", 28, 70.08, 0.01],
      ["htd8", 32, 80.16, 0.01],
      ["htd8", 40, 100.49, 0.01],
      ["t5", 10, 15.05, 0.05],
      ["t5", 20, 31, 0.05],
      ["t5", 60, 94.65, 0.05],
      ["at5", 20, 30.6, 0.05],
      ["at5", 60, 94.25, 0.05],
    ];
    for (const [groove, teeth, diameter, room] of table) expect(Math.abs(pulleyOutsideDiameter(teeth, groove) - diameter), `${groove} ${teeth}`).toBeLessThanOrEqual(room + 1e-9);
  });

  it.each(BELTS)("%s: a closed, smooth outline with land between the grooves for every number of teeth", (groove) => {
    for (let teeth = minPulleyTeeth(groove); teeth <= MAX_PULLEY_TEETH; teeth += 1) {
      const outsideRadius = pulleyOutsideDiameter(teeth, groove) / 2;
      const pieces = pulleyToothOutline({ teeth, outsideRadius, groove });
      const all = pieces.map(ends);
      const label = `${groove} ${teeth}`;
      let turned = 0;
      all.forEach((piece, index) => {
        const next = all[(index + 1) % all.length];
        if (!(Math.hypot(piece.to.x - next.from.x, piece.to.z - next.from.z) < 1e-9)) throw new Error(`${label}: gap after piece ${index}`);
        if (!(piece.out.x * next.into.x + piece.out.z * next.into.z > 1 - 1e-9)) throw new Error(`${label}: corner after piece ${index}`);
        if (!(piece.length > 0.01)) throw new Error(`${label}: piece ${index} is ${piece.length} long`);
        turned += piece.from.x * piece.to.z - piece.from.z * piece.to.x;
      });
      expect(turned, label).toBeGreaterThan(0);
      // The land on the outside circle runs on in the turning sense and the grooves' bottoms are as deep as given.
      const perTooth = pieces.length / teeth;
      const land = pieces[perTooth - 1];
      if (land.kind !== "arc") throw new Error(`${label}: no land`);
      expect(land.radius).toBeCloseTo(outsideRadius, 9);
      expect(land.end - land.start, label).toBeGreaterThan(0);
      const deepest = Math.min(...all.slice(0, perTooth).map((piece) => Math.hypot(piece.from.x, piece.from.z)));
      const { depth, floorHalf } = pulleyGrooveForm(groove, teeth);
      if (floorHalf > 0) expect(deepest, label).toBeCloseTo(Math.hypot(outsideRadius - depth, floorHalf), 6);
    }
  });

  it("T5 is 3.32 mm wide between its flanks at the outside circle, AT5 2.7 mm at the bottom", () => {
    const across = (groove: "t5" | "at5", depthAt: number) => {
      const outsideRadius = 50;
      const [, flank] = pulleyToothOutline({ teeth: 60, outsideRadius, groove });
      if (flank.kind !== "line") throw new Error("no flank");
      const slope = (flank.to.z - flank.from.z) / (flank.to.x - flank.from.x);
      return 2 * Math.abs(flank.from.z + (outsideRadius - depthAt - flank.from.x) * slope);
    };
    expect(across("t5", 0)).toBeCloseTo(3.32, 6);
    expect(across("at5", 1.1)).toBeCloseTo(2.7, 6);
  });

  it("GT2 keeps its arcs, one by one", () => {
    const measures = pulleyMeasures(pulley({ teeth: 20 }));
    expect(pulleyToothOutline(measures)).toEqual(pulleyToothArcs(measures).map((arc) => ({ kind: "arc", ...arc })));
  });

  it.each(BELTS)("%s: the display mesh is closed and as large as the outline says", (groove) => {
    for (const teeth of [minPulleyTeeth(groove), 25, 26, 90, 200]) {
      const shape = pulley({ pulleyGroove: groove, teeth, pulleyFlange: 0, pulleyHubHeight: 0, centerHoleSize: 0 });
      const measures = pulleyMeasures(shape);
      expect(measures.teeth).toBe(Math.max(teeth, minPulleyTeeth(groove)));
      const position = createPulleyGeometry(shape).getAttribute("position");
      const edges = new Map<string, number>();
      const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join(",");
      let volume = 0;
      for (let i = 0; i < position.count; i += 3) {
        const [a, b, c] = [i, i + 1, i + 2].map((j) => [position.getX(j), position.getY(j), position.getZ(j)]);
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        const keys = [key(i), key(i + 1), key(i + 2)];
        keys.forEach((from, k) => { const to = keys[(k + 1) % 3]; if (from !== to) edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1); });
      }
      const open = [...edges].filter(([edge, count]) => { const [a, b] = edge.split("|"); return count !== 1 || edges.get(`${b}|${a}`) !== 1; });
      expect(open.length, `${groove} ${teeth}`).toBe(0);
      const area = volume / measures.height;
      expect(area).toBeLessThan(Math.PI * measures.outsideRadius ** 2);
      expect(area).toBeGreaterThan(Math.PI * measures.rootRadius ** 2);
    }
  });

  it("a size gives the teeth back, and too few are held to what the belt bends round", () => {
    for (const groove of BELTS) {
      const fields = pulley({ pulleyGroove: groove, teeth: 40 });
      for (let teeth = minPulleyTeeth(groove); teeth <= MAX_PULLEY_TEETH; teeth += 1) {
        const { width } = pulleyFootprint({ ...fields, teeth });
        expect(pulleyFromSize({ ...fields, teeth: 41 }, { width }).teeth, `${groove} ${teeth}`).toBe(teeth);
      }
      expect(pulleyMeasures({ ...fields, teeth: 3 }).teeth).toBe(PULLEY_BELTS[groove].minTeeth);
    }
  });

  it("a new pulley and one sized by the assistant take the belt", () => {
    const asset = libraryShapeAssets.find((entry) => entry.kind === "pulley")!;
    const made = makeShapeFromAsset(asset, undefined, { pulleyGroove: "htd8", teeth: 20 });
    expect(made).toMatchObject({ pulleyGroove: "htd8", teeth: 22 });
    expect(made.pulleyDiameter).toBeUndefined();
    expect(made.width).toBeCloseTo(pulleyFootprint(made).width, 6);
    const byWidth = makeShapeFromAsset(asset, undefined, { pulleyGroove: "htd5", width: pulleyFootprint({ ...made, pulleyGroove: "htd5", teeth: 36 }).width });
    expect(byWidth.teeth).toBe(36);
    const target = makeShapeFromAsset(asset, undefined, {});
    const patch = mcpPulleySizePatch(target, { pulleyGroove: "htd8" });
    expect(patch.teeth).toBe(22);
  });

  it("the exact body's outline is lines and arcs", () => {
    const profile = cadModifierProfileForShape(pulley({ pulleyGroove: "htd5", teeth: 20 }));
    const kinds = new Set(profile?.loops[0].segments.map((segment) => segment.kind));
    expect(kinds).toEqual(new Set(["arc", "line"]));
    expect(profile?.loops[0].segments).toHaveLength(20 * 8);
  });
});
