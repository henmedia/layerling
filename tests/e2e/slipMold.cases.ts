// The tests of slipMold.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 8, 11, 13]);
import Module from "manifold-3d";
import { meshForShape } from "@/lib/editorMeshCore";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";
import type { WorkplaneShape } from "@/types/layerling";

/* The slip cast kind: a terracotta pot (rolled rim, foot ring) made hollow, in the pieces asked for. */
const kernel = (async () => { const k = await Module(); k.setup(); return k; })();
const scene = (body: any) => body.rotate([-90, 0, 0]);
let potCache: Promise<{ k: any; body: any }> | null = null;
function pot() {
  return (potCache ??= (async () => {
    const k = await kernel;
    const bead = Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 12; return [65 + 6 * Math.cos(a), 112 + 6 * Math.sin(a)]; });
    const outside = new k.CrossSection([[[0, 4], [44.6, 4], [45, 0], [50, 0], [64, 106], ...bead, [64, 120], [0, 120]]] as any).revolve(96);
    const inside = new k.CrossSection([[[0, 10], [44, 10], [58, 120.5], [0, 120.5]]] as any).revolve(96);
    return { k, body: scene(outside.subtract(inside)) };
  })());
}
const runCache = new Map<string, ReturnType<typeof runFresh>>();
const runFresh = async (o: Partial<MoldOptions>) => {
  const { k, body } = await pot();
  const result = moldForSolid(k, body, normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 8, keySize: 12, keyFit: 0.3, ...o }), false);
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  return result;
};
const run = (o: Partial<MoldOptions>) => {
  const key = JSON.stringify(o);
  let cached = runCache.get(key);
  if (!cached) {
    cached = runFresh(o);
    runCache.set(key, cached);
  }
  return cached;
};


/** Edges shared by other than two triangles once corners at the same place are taken as one, as a slicer reads the mesh. */
function badEdges(solid: any) {
  const mesh = solid.getMesh();
  const ids = new Map<string, number>();
  const id = (corner: number) => {
    const o = mesh.triVerts[corner] * mesh.numProp;
    const key = [0, 1, 2].map((k) => Math.round(mesh.vertProperties[o + k] * 1e4)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const v = [id(t), id(t + 1), id(t + 2)];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    for (let e = 0; e < 3; e++) {
      const a = v[e], b = v[(e + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count !== 2).length;
}


/** The piece made larger about its middle so that nothing of it moves out by more than `mm`: into whatever closes it. */
function grownBy(piece: any, mm: number) {
  const box = piece.boundingBox();
  const middle = [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2);
  const reach = Math.max(...[0, 1, 2].map((k) => (box.max[k] - box.min[k]) / 2));
  const f = 1 + mm / reach;
  return piece.translate(middle.map((v) => -v)).scale([f, f, f]).translate(middle);
}

/** The separate bodies of a solid (a hollow shut inside one is part of it, not a body). */
function bodies(solid: any) {
  return solid.decompose().filter((part: any) => part.volume() > 0).length;
}

let vaseSolidCache: Promise<{ k: any; solid: any }> | null = null;
function vaseSolid() {
  return (vaseSolidCache ??= (async () => {
    const k = await kernel;
    const mesh = meshForShape({ id: "v", name: "Vase", kind: "vase", x: 0, z: 0, elevation: 0, size: 120, width: 120, depth: 120, height: 180, rotation: 0, color: "#2e8b8b" } as WorkplaneShape);
    const built = new k.Mesh({ numProp: 3, vertProperties: new Float32Array((mesh.vertices as any[]).flatMap((v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]))), triVerts: new Uint32Array((mesh.faces as any[]).flatMap((f) => [f[0], f[1], f[2]])) });
    built.merge();
    return { k, solid: new k.Manifold(built) };
  })());
}

/** The vase of the shapes library, 120 × 120 × 180 mm, in the cases it gets as they are laid out to print. */
async function vaseCases(o: Partial<MoldOptions>) {
  const { k, solid } = await vaseSolid();
  const result = moldForSolid(k, solid, normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 10, keySize: 12, keyFit: 0.3, wall: 4, ...o }));
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  return result.parts.filter((part) => part.role === "slipFrame").map((part) => part.solid.rotate([90, 0, 0]));
}

/** The level ceilings of a part standing on the bed (z up), each with its area and how far across it is, mm. */
function ceilings(solid: any) {
  const { min } = solid.boundingBox();
  const mesh = solid.getMesh();
  const levels = new Map<number, number>();
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => { const o = mesh.triVerts[t + q] * mesh.numProp; return [0, 1, 2].map((e) => mesh.vertProperties[o + e]); });
    const twice = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    // The grooves in the face on the bed are 1.6 mm deep and wide: those bridge anywhere.
    if (twice >= 0 || Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) > 0.01 || a[2] < min[2] + 2) continue;
    const level = Math.round(a[2] * 20) / 20;
    levels.set(level, (levels.get(level) ?? 0) - twice / 2);
  }
  return [...levels].filter(([, area]) => area > 30).flatMap(([level]) =>
    // What holds it a hair wider: a bracket's slope leaves a strip that thin along the rim at this height.
    solid.slice(level + 0.1).subtract(solid.slice(level - 0.1).offset(0.5, "Miter", 4)).decompose().map((piece: any) => {
      const points = piece.toPolygons().flat() as [number, number][];
      return { area: piece.area(), across: Math.max(...points.flatMap((p) => points.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))) };
    })).filter((piece) => piece.area > 30);
}

describe("slip cast mold", () => {
  it("makes 3 sides and a base that come off, keyed, and fills the pot's inside", async () => {
    const result = await run({ slipSides: 3, slipBase: true, slipBaseSeam: 8, slipMake: "plaster" });
    expect(result.parts.map((part) => `${part.role}${part.number ?? ""}`)).toEqual(["slipSide1", "slipSide2", "slipSide3", "slipBase"]);
    expect(result.slip!.ok).toBe(true);
    expect(result.slip!.flags.some((flag) => flag.kind === "noHollow")).toBe(false);
    expect(result.keys).toBe(9);
    expect(result.slip!.scale).toBeCloseTo(1 / (0.92 * 1.0021), 6);
    let overlap = 0;
    for (let i = 0; i < result.parts.length; i++) for (let j = i + 1; j < result.parts.length; j++) overlap += result.parts[i].solid.intersect(result.parts[j].solid).volume();
    expect(overlap).toBeLessThan(0.01);
    console.log("SLIP", JSON.stringify({ optimal: result.slip!.optimal, foot: result.slip!.foot, pieces: result.slip!.pieces.map((p) => [p.name, p.number, Math.round(p.stuckMm2), +p.dryKg.toFixed(2)]) }));
  });
  it("makes the foot's hollow with the base, its seam below the hollow's top too, and flags pieces that lock", async () => {
    const low = await run({ slipSides: 3, slipBase: true, slipBaseSeam: 2, slipMake: "plaster" });
    expect(low.slip!.flags).toEqual([]);
    expect(low.slip!.ok).toBe(true);
    const drop = await run({ slipSides: 1, slipBase: false, slipMake: "plaster" });
    expect(drop.slip!.ok).toBe(false);
    expect(drop.warnings).toContain("undercut");
  });
  it("makes a printable case for each piece: panels in one piece each, apart from each other and from the plaster", async () => {
    const plaster = await run({ slipSides: 3, slipBase: true, slipBaseSeam: 8, slipMake: "plaster" });
    const cases = await run({ slipSides: 3, slipBase: true, slipBaseSeam: 8, slipMake: "cases", slipClips: "printed", wall: 3 });
    const names = cases.parts.map((part) => `${part.role}${part.number ?? ""}`);
    expect(names.slice(0, 9)).toEqual(["slipFrame1", "slipArc1", "slipFloor1", "slipFrame2", "slipArc2", "slipFloor2", "slipFrame3", "slipArc3", "slipFloor3"]);
    expect(names.slice(9, 12)).toEqual(["slipBaseRing1", "slipBaseRing2", "slipBasePlate"]);
    expect(names[12]).toMatch(/^slipClips\d+$/);
    const report = cases.slip!.cases!;
    expect(report.panels).toBe(12);
    // The thickened base plate (key radius 6 + 1.2 backing = 7.2) + 3 mm ring flange = 10.2 mm.
    expect(report.pair).toBeCloseTo(10.2, 4);
    const groups = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]];
    groups.forEach((group, g) => {
      const piece = plaster.parts[g].solid;
      for (const i of group) {
        const panel = cases.parts[i].solid;
        expect(bodies(panel), names[i]).toBe(1);
        expect(badEdges(panel), `${names[i]} bad edges`).toBe(0);
        expect(panel.intersect(piece).volume(), `${names[i]} in the plaster`).toBeLessThan(0.05);
        for (const j of group) if (j > i) {
          const both = panel.intersect(cases.parts[j].solid);
          expect(both.volume(), `${names[i]} with ${names[j]} ${JSON.stringify([both.boundingBox().min.map(Math.round), both.boundingBox().max.map(Math.round)])}`).toBeLessThan(0.05);
        }
      }
      // Closed round the plaster but on its open face: the piece, grown a little (less than the play round a tongue is from it), is all inside the case and itself
      // except over the open face (its top, or its bottom for the base turned over).
      const box = piece.boundingBox();
      const closed = group.reduce((sum, i) => sum.add(cases.parts[i].solid), piece);
      const open = g === 3 ? -1 : 1;
      // Scene y is up: cut the open face away and look for any place the piece's outside is not walled.
      const grown = grownBy(piece, 0.4);
      const trimmed = grown.trimByPlane([0, -open, 0], -(open > 0 ? box.max[1] - 2 : -(box.min[1] + 2)));
      const left = trimmed.subtract(closed);
      expect(left.volume(), `${names[group[0]]} leaks ${JSON.stringify(left.decompose().map((bit: any) => [Math.round(bit.volume()), bit.boundingBox().min.map(Math.round), bit.boundingBox().max.map(Math.round)]).filter((b: any) => b[0] > 0))}`).toBeLessThan(1);
    });
    console.log("CASES", JSON.stringify({ report, volumes: cases.parts.map((part) => [`${part.role}${part.number ?? ""}`, Math.round(part.solid.volume() / 1000)]) }));
  });
  it("makes a drop-out's case with flanges for bulldog clips and no printed clips", async () => {
    const result = await run({ slipSides: 1, slipBase: false, slipMake: "cases", slipClips: "bulldog", wall: 3 });
    expect(result.parts.map((part) => `${part.role}${part.number ?? ""}`)).toEqual(["slipDropRing1", "slipDropRing2", "slipDropPlate"]);
    expect(result.slip!.flags.some((flag) => flag.kind === "clipsThick")).toBe(false);
    const thick = await run({ slipSides: 2, slipBase: true, slipMake: "cases", slipClips: "bulldog", wall: 6 });
    expect(thick.slip!.flags.some((flag) => flag.kind === "clipsThick")).toBe(true);
    expect(thick.parts.filter((part) => part.role === "slipFrame")).toHaveLength(2);
  });
  it.each([[2, true], [4, false], [1, true]] as const)("closes every case round its piece: %i sides, base %s", async (sides, base) => {
    const plaster = await run({ slipSides: sides, slipBase: base, slipBaseSeam: 10, slipMake: "plaster" });
    const cases = await run({ slipSides: sides, slipBase: base, slipBaseSeam: 10, slipMake: "cases", slipClips: "bulldog", wall: 3 });
    const panels = cases.parts.filter((part) => part.role !== "slipClips");
    const perCase = sides > 1 ? 3 : 3;
    plaster.parts.forEach((piecePart, g) => {
      const piece = piecePart.solid;
      const group = panels.slice(g * perCase, g * perCase + perCase);
      group.forEach((panel) => {
        expect(bodies(panel.solid), `${panel.role}${panel.number ?? ""}`).toBe(1);
        expect(badEdges(panel.solid), `${panel.role}${panel.number ?? ""} bad edges`).toBe(0);
        const size = panel.solid.boundingBox();
        expect(size.max[1] - size.min[1], `${panel.role}${panel.number ?? ""} height`).toBeLessThan(panel.role === "slipFloor" ? 20 : 1000);
      });
      const box = piece.boundingBox();
      const closed = group.reduce((sum, panel) => sum.add(panel.solid), piece);
      // The base's case, and a one piece side's without a base, is open below (poured turned over).
      const openBelow = piecePart.role === "slipBase" || (sides === 1 && !base);
      const grown = grownBy(piece, 0.4);
      const trimmed = openBelow ? grown.trimByPlane([0, 1, 0], box.min[1] + 2) : grown.trimByPlane([0, -1, 0], -(box.max[1] - 2));
      const left = trimmed.subtract(closed);
      expect(left.volume(), `${piecePart.role}${piecePart.number ?? ""} leaks ${JSON.stringify(left.decompose().filter((bit: any) => bit.volume() > 0.5).map((bit: any) => [Math.round(bit.volume()), bit.boundingBox().min.map(Math.round), bit.boundingBox().max.map(Math.round)]))}`).toBeLessThan(1);
    });
  });
  it("hollows the vessel's face in a frame, turns each part to print and makes the parts too large for the plate in pieces", async () => {
    const whole = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", wall: 4 });
    const frame = whole.parts.find((part) => part.role === "slipFrame")!.solid;
    expect(frame.decompose().some((part: any) => part.volume() < -1000), "a hollow shut in the frame").toBe(true);
    expect(whole.slip!.cases!.sizes.every((size) => !size.piece)).toBe(true);
    // A small plate: the outer walls, the base's ring and its plate come in pieces, each of which goes on it.
    const small = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", wall: 4, slipPlate: [170, 170, 0] });
    const sizes = small.slip!.cases!.sizes;
    const pieces = sizes.filter((size) => size.piece);
    expect(pieces.some((size) => size.name === "arc")).toBe(true);
    expect(pieces.some((size) => size.name === "basePlate")).toBe(true);
    for (const size of pieces) expect(Math.min(size.x, size.y), `${size.name}${size.number} piece ${size.piece}`).toBeLessThanOrEqual(170);
    for (const size of pieces) expect(Math.max(size.x, size.y), `${size.name}${size.number} piece ${size.piece}`).toBeLessThanOrEqual(170);
    const panels = small.parts.filter((part) => part.role !== "slipClips");
    for (const panel of panels) {
      expect(bodies(panel.solid), `${panel.role}${panel.number ?? ""}-${panel.piece ?? 0}`).toBe(1);
      expect(badEdges(panel.solid), `${panel.role}${panel.number ?? ""}-${panel.piece ?? 0} bad edges`).toBe(0);
    }
    // The pieces of one panel touch but do not overlap.
    const arcs = panels.filter((part) => part.role === "slipArc" && part.number === 1);
    expect(arcs.length).toBeGreaterThan(1);
    expect(arcs[0].solid.intersect(arcs[1].solid).volume()).toBeLessThan(0.05);
    const plates = panels.filter((part) => part.role === "slipBasePlate");
    expect(plates[0].solid.intersect(plates[1].solid).volume()).toBeLessThan(0.05);
    // A printer too low for the outer wall: it comes in pieces one above another.
    const low = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", wall: 4, slipPlate: [300, 300, 90] });
    const lowArcs = low.slip!.cases!.sizes.filter((size) => size.name === "arc" && size.number === 1);
    expect(lowArcs.length).toBeGreaterThan(1);
    for (const size of lowArcs) expect(size.z).toBeLessThanOrEqual(90);
  }, 120000);
  it("sets the joints' play, cuts strap grooves round the plaster, and pours through a printed spout", async () => {
    const tight = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", slipFitTest: true, slipPlay: 0.1 });
    const loose = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", slipFitTest: true, slipPlay: 0.5 });
    const fit = (result: Awaited<ReturnType<typeof run>>) => result.parts.filter((part) => part.role === "slipFitTest").reduce((sum, part) => sum + part.solid.volume(), 0);
    // More play: the groove wider and the tongue thinner, so less in the fit test's two pieces.
    expect(fit(loose)).toBeLessThan(fit(tight) - 1);
    // Grooves: the plaster a little less with them, in both kinds, two on a pot this tall.
    const plain = await run({ slipSides: 3, slipBase: true, slipMake: "plaster", slipStraps: false });
    const strapped = await run({ slipSides: 3, slipBase: true, slipMake: "plaster", slipStraps: true });
    expect(strapped.slip!.straps).toBe(2);
    expect(plain.slip!.straps).toBe(0);
    for (let i = 0; i < 3; i += 1) expect(strapped.parts[i].solid.volume()).toBeLessThan(plain.parts[i].solid.volume() - 500);
    expect(strapped.parts[3].solid.volume()).toBeCloseTo(plain.parts[3].solid.volume(), 0);
    // A one piece side's grooves come from both halves of its ring.
    const drop = await run({ slipSides: 1, slipBase: false, slipMake: "cases", slipClips: "bulldog", slipStraps: true });
    for (const part of drop.parts) {
      expect(bodies(part.solid), `${part.role}${part.number ?? ""}`).toBe(1);
      expect(badEdges(part.solid), `${part.role}${part.number ?? ""} bad edges`).toBe(0);
    }
    // The spout: the plaster stops at the rim, and a funnel wider than the rim stands on it, apart from the plaster.
    const spare = await run({ slipSides: 3, slipBase: true, slipMake: "plaster", spare: 30 });
    const spout = await run({ slipSides: 3, slipBase: true, slipMake: "plaster", spare: 30, slipSpout: true });
    const funnel = spout.parts.find((part) => part.role === "slipSpout")!;
    expect(funnel).toBeTruthy();
    expect(bodies(funnel.solid)).toBe(1);
    expect(badEdges(funnel.solid)).toBe(0);
    const height = (result: Awaited<ReturnType<typeof run>>) => result.parts[0].solid.boundingBox().max[1];
    expect(height(spare) - height(spout)).toBeGreaterThan(29);
    for (const part of spout.parts) if (part !== funnel) expect(funnel.solid.intersect(part.solid).volume()).toBeLessThan(0.05);
    const cases = await run({ slipSides: 3, slipBase: true, slipMake: "cases", slipClips: "bulldog", slipSpout: true });
    expect(cases.parts.some((part) => part.role === "slipSpout")).toBe(true);
  }, 180000);
  it("flags too little draft, and lays Optimal's seams on a faceted vessel's edges", async () => {
    const k = await kernel;
    // Six facets, the walls 1.5 degrees off upright: a drop-out comes off, but drags.
    const hexagon = (r: number) => new k.CrossSection([Array.from({ length: 6 }, (_, i) => [r * Math.cos((i * Math.PI) / 3), r * Math.sin((i * Math.PI) / 3)])] as any);
    const lean = Math.tan((1.5 * Math.PI) / 180) * 120;
    const steep = hexagon(50).extrude(120, 0, 0, [(50 + lean) / 50, (50 + lean) / 50]).subtract(hexagon(45).extrude(121, 0, 0, [(45 + lean) / 45, (45 + lean) / 45]).translate([0, 0, 6]));
    const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 8, keySize: 12, slipSides: 1, slipBase: false, slipMake: "plaster" });
    const drop = moldForSolid(k, scene(steep), options, false);
    if ("error" in drop) throw new Error(drop.error);
    expect(drop.slip!.ok).toBe(true);
    expect(drop.slip!.pieces[0].drags).toBe(true);
    expect(drop.slip!.pieces[0].dragMm2).toBeGreaterThan(10000);
    // Narrowing upward, it needs side pieces: Optimal turns their seams onto the corners (every 60 degrees).
    const jar = hexagon(55).extrude(150, 0, 0, [0.85, 0.85]).subtract(hexagon(50).extrude(151, 0, 0, [0.84, 0.84]).translate([0, 0, 6]));
    const sided = moldForSolid(k, scene(jar), options, false);
    if ("error" in sided) throw new Error(sided.error);
    const optimal = sided.slip!.optimal!;
    expect(optimal.sides).toBeGreaterThan(1);
    expect(sided.slip!.optimalOnRidges).toBe(true);
    expect(optimal.turn % 60).toBe(0);
  }, 120000);
  it("thickens the base plate so full base keys sit inside it and it prints flat with no bosses or flange overhang", async () => {
    const { k, body } = await pot();
    const runLaidOut = (o: Partial<MoldOptions>) => {
      const result = moldForSolid(k, body, normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 8, keySize: 12, keyFit: 0.3, ...o }), true);
      if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
      return result;
    };
    const noKeys = runLaidOut({ slipSides: 3, slipBase: true, keys: false, keySize: 12, wall: 4, slipMake: "cases", slipClips: "printed" });
    const thick = runLaidOut({ slipSides: 3, slipBase: true, keys: true, keySize: 12, wall: 4, slipMake: "cases", slipClips: "printed", slipThickBase: true });
    const bossed = runLaidOut({ slipSides: 3, slipBase: true, keys: true, keySize: 12, wall: 4, slipMake: "cases", slipClips: "printed", slipThickBase: false });
    const plasterThick = await run({ slipSides: 3, slipBase: true, keys: true, keySize: 12, wall: 4, slipMake: "plaster", slipThickBase: true });
    const plasterBossed = await run({ slipSides: 3, slipBase: true, keys: true, keySize: 12, wall: 4, slipMake: "plaster", slipThickBase: false });
    const plateOf = (res: ReturnType<typeof runLaidOut>) => res.parts.find((part) => part.role === "slipBasePlate")!.solid.rotate([90, 0, 0]);
    const heightOf = (solid: any) => { const box = solid.boundingBox(); return box.max[2] - box.min[2]; };
    const bedArea = (solid: any) => solid.slice(solid.boundingBox().min[2] + 0.1).area();

    // Base plaster keys stay full-sized and identical regardless of slipThickBase.
    const baseThick = plasterThick.parts.find((part) => part.role === "slipBase")!.solid;
    const baseBossed = plasterBossed.parts.find((part) => part.role === "slipBase")!.solid;
    expect(baseThick.volume()).toBeCloseTo(baseBossed.volume(), 2);

    const noKeyPlate = plateOf(noKeys);
    const thickPlate = plateOf(thick);
    const bossedPlate = plateOf(bossed);

    expect(thick.slip!.keys).toBe(bossed.slip!.keys);
    expect(thick.slip!.keys).toBeGreaterThan(noKeys.slip!.keys);
    // Key radius 6 + 1.2 backing = 7.2 mm plate vs 4 mm wall -> +3.2 mm taller, flat across the entire plate & flange.
    expect(heightOf(thickPlate) - heightOf(noKeyPlate)).toBeCloseTo(3.2, 2);
    expect(bedArea(thickPlate)).toBeCloseTo(bedArea(noKeyPlate), 0);
    expect(bodies(thickPlate)).toBe(1);
    expect(badEdges(thickPlate)).toBe(0);
    // Matching wider clips reported for the base ring-to-plate joint (7.2 + 4 = 11.2 mm), laid out in their own row.
    expect(thick.slip!.cases!.pair).toBeCloseTo(11.2, 4);
    const clipsSolid = thick.parts.find((part) => part.role === "slipClips")!.solid;
    expect(badEdges(clipsSolid)).toBe(0);
    const clipBodies = clipsSolid.decompose().filter((part: any) => part.volume() > 0);
    expect(clipBodies.length).toBe(thick.slip!.cases!.clips);
    // In editor coords (Y up), the clip grid lies in XZ; wider clips share one Z row separate from the standard clips.
    const wideClips = clipBodies.filter((clip: any) => { const b = clip.boundingBox(); return b.max[2] - b.min[2] > 14; });
    const stdClips = clipBodies.filter((clip: any) => { const b = clip.boundingBox(); return b.max[2] - b.min[2] <= 14; });
    expect(wideClips.length).toBeGreaterThan(0);
    expect(stdClips.length).toBeGreaterThan(0);
    const wideRowCenters = new Set(wideClips.map((clip: any) => { const b = clip.boundingBox(); return Math.round((b.min[2] + b.max[2]) / 2); }));
    expect(wideRowCenters.size).toBe(1);
    const wideZ = [...wideRowCenters][0];
    const stdRowMin = Math.min(...stdClips.map((clip: any) => clip.boundingBox().min[2]));
    const stdRowMax = Math.max(...stdClips.map((clip: any) => clip.boundingBox().max[2]));
    expect(wideZ < stdRowMin || wideZ > stdRowMax).toBe(true);

    // With slipThickBase turned off, bosses still protrude below the plate.
    expect(heightOf(bossedPlate)).toBeGreaterThan(heightOf(noKeyPlate) + 5);
    expect(bedArea(bossedPlate)).toBeLessThan(bedArea(noKeyPlate) * 0.25);
    expect(bossed.slip!.cases!.pair).toBeCloseTo(8, 4);

    // Keys that just reach the plate's face still get their boss when it is not thickened: no hole, no thin skin.
    const small = runLaidOut({ slipSides: 3, slipBase: true, keys: true, keySize: 8, wall: 4, slipMake: "cases", slipClips: "printed", slipThickBase: false });
    expect(heightOf(plateOf(small))).toBeGreaterThan(heightOf(noKeyPlate) + 1);
  }, 120000);
  it("prints a frame with no level ceiling: its flange for the floor lies on the bed", async () => {
    for (const slipSides of [2, 3]) for (const frame of await vaseCases({ slipSides, slipBase: true })) {
      expect(ceilings(frame)).toEqual([]);
      expect(bodies(frame)).toBe(1);
      expect(badEdges(frame)).toBe(0);
    }
  }, 120000);
  it("holds a frame's flange with brackets where it prints up in the air, so it is only short bridges", async () => {
    // With no base piece the vessel's bottom would hang if the frame stood on its foot: it prints on its top.
    for (const slipSides of [2, 3]) for (const frame of await vaseCases({ slipSides, slipBase: false })) {
      const bridges = ceilings(frame);
      expect(bridges.length).toBeGreaterThan(4);
      for (const bridge of bridges) expect(bridge.across).toBeLessThan(42);
      expect(bodies(frame)).toBe(1);
      expect(badEdges(frame)).toBe(0);
    }
  }, 120000);
});
