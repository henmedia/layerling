import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module, { type CrossSection } from "manifold-3d";
import { checkClearance, clearanceCheckShapes, clearanceMeshShape } from "@/lib/clearanceCheck";
import { groupedShape } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { DRAW_LATCH_PLAY, DRAW_LATCH_SUPPORT_GAP, DRAW_LATCH_TABS_OVERLAP, DRAW_LATCH_TAB_OVERLAP, DRAW_LATCH_TAB_WIDTH, MAX_LID_DRAW_CLAMP, MAX_LID_DRAW_WIDTH, MIN_LID_DRAW_CLAMP, MIN_LID_DRAW_WIDTH, lidDrawLatchMeasures, lidDrawLatchPull, lidDrawLatchSections } from "@/lib/lidDrawLatch";
import { LID_DEFAULTS, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

const WIDTHS = [MIN_LID_DRAW_WIDTH, 12, 16, 20, MAX_LID_DRAW_WIDTH];
const CLAMPS = [MIN_LID_DRAW_CLAMP, 0.2, 0.5, MAX_LID_DRAW_CLAMP];

describe("a draw latch on a lid (Discussion #2047)", () => {
  it("is a fifth kind of latch with a clamp kept to what is offered", () => {
    expect(normalizeLidOptions({ latchStyle: "draw" }).latchStyle).toBe("draw");
    expect(LID_DEFAULTS.drawClamp).toBe(0.2);
    expect(normalizeLidOptions({ drawClamp: 5 }).drawClamp).toBe(MAX_LID_DRAW_CLAMP);
    expect(normalizeLidOptions({ drawClamp: -1 }).drawClamp).toBe(MIN_LID_DRAW_CLAMP);
    // Narrower than its two plates and the link between them allow, it is made as narrow as it can be.
    expect(lidDrawLatchMeasures(6, 0.2).width).toBe(MIN_LID_DRAW_WIDTH);
  });

  it("goes over centre: the link is pulled tightest past where the lever is shut, and gives the clamp when shut", () => {
    for (const width of WIDTHS) {
      for (const clamp of CLAMPS) {
        const measures = lidDrawLatchMeasures(width, clamp);
        const pull = lidDrawLatchPull(measures);
        expect(pull.shut).toBeCloseTo(clamp, 6);
        // A snap of a tenth of a millimetre or more past what holds it shut.
        expect(pull.dead - pull.shut).toBeGreaterThan(0.15);
        // Shut, the cross pin is past the line from the lever's pin to the lid's, on the wall's side.
        expect(measures.link[0]).toBeLessThan(measures.pivot[0]);
        expect(measures.dead[0]).toBeCloseTo(measures.pivot[0], 9);
        // The link fits between the lever's plates with the play on both sides.
        expect(measures.linkWidth + 2 * (measures.plate + DRAW_LATCH_PLAY)).toBeCloseTo(measures.width, 9);
        expect(measures.linkWidth).toBeGreaterThan(5);
      }
    }
  });

  it("draws its parts apart from each other, the pins and the wall, with the play of a part printed in place", async () => {
    const kernel = await Module();
    kernel.setup();
    for (const width of WIDTHS) {
      for (const clamp of [MIN_LID_DRAW_CLAMP, MAX_LID_DRAW_CLAMP]) {
        const created: { delete?: () => void }[] = [];
        const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
        try {
          const measures = lidDrawLatchMeasures(width, clamp);
          const parts = lidDrawLatchSections(kernel, measures, created);
          const pin = keep(keep(kernel.CrossSection.circle(measures.pin, 48)).translate(measures.pivot));
          const lidPin = keep(keep(kernel.CrossSection.circle(measures.pin, 48)).translate([measures.out, 0]));
          // The wall up to the rim, and the lid's plate on it, in front of which nothing may come closer than 0.4 mm.
          const wall = keep(keep(kernel.CrossSection.square([40, 80])).translate([-40 + 0.4 - DRAW_LATCH_PLAY, -70]));
          // Two sections are `gap` apart when each grown by half of it does not touch the other.
          const apart = (a: CrossSection, b: CrossSection, gap: number) => keep(keep(a.offset(gap / 2 - 1e-3, "Round")).intersect(keep(b.offset(gap / 2 - 1e-3, "Round")))).area();
          for (const [a, b] of [[parts.leverMiddle, parts.link], [parts.leverMiddle, pin], [parts.leverSide, pin], [parts.link, pin], [parts.link, parts.rest], [parts.leverMiddle, parts.rest], [parts.leverSide, parts.rest]] as const) {
            expect(apart(a, b, DRAW_LATCH_PLAY)).toBe(0);
          }
          for (const part of [parts.leverMiddle, parts.leverSide, parts.link]) expect(keep(part.intersect(wall)).area()).toBe(0);
          // The hook prints that much lower than it bears on the lid's pin: it overlaps where the pin will be.
          expect(keep(parts.link.intersect(lidPin)).area()).toBeGreaterThan(0);
          // Each part is one piece, the lever's ring and the link's ring closed round their pins.
          expect(parts.link.numContour()).toBe(2);
          expect(parts.leverMiddle.area()).toBeGreaterThan(0);
        } finally {
          Array.from(new Set(created)).forEach((value) => value.delete?.());
        }
      }
    }
  });

  it("prints every moving part and the rest in 0.2 mm layers without supports or hanging ends (#3166)", async () => {
    const kernel = await Module();
    kernel.setup();
    const layer = 0.2;
    // Maximum air gap directly below a new island or >45-degree ring transition sitting with 0.3 mm play over another part:
    // 0.3 mm nominal play + up to 0.1 mm half-layer offset + ~0.12 mm concentric curvature/bevel allowance <= 0.61 mm.
    const maxAirBelow = 0.61;
    const minFirstLine = 0.42;

    const sliceIntervals = (section: CrossSection, z: number): [number, number][] => {
      const xs: number[] = [];
      for (const poly of section.toPolygons() as [number, number][][]) {
        for (let i = 0; i < poly.length; i += 1) {
          const [x1, y1] = poly[i];
          const [x2, y2] = poly[(i + 1) % poly.length];
          if ((y1 <= z && y2 > z) || (y2 <= z && y1 > z)) xs.push(x1 + ((z - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      const intervals: [number, number][] = [];
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1e-6) intervals.push([xs[i], xs[i + 1]]);
      return intervals;
    };

    const airBelow = (o: number, z: number, supports: CrossSection[], supportPolys: [number, number][][][]) => {
      for (const support of supports) {
        if (sliceIntervals(support, z).some(([a, b]) => o >= a - 1e-6 && o <= b + 1e-6)) return 0;
      }
      let highest = -Infinity;
      for (const polys of supportPolys) {
        for (const poly of polys) {
          for (let i = 0; i < poly.length; i += 1) {
            const [x1, y1] = poly[i];
            const [x2, y2] = poly[(i + 1) % poly.length];
            if ((x1 <= o && x2 >= o) || (x2 <= o && x1 >= o)) {
              if (Math.abs(x2 - x1) < 1e-9) {
                if (y1 <= z + 1e-6) highest = Math.max(highest, y1);
                if (y2 <= z + 1e-6) highest = Math.max(highest, y2);
              } else {
                const y = y1 + ((o - x1) / (x2 - x1)) * (y2 - y1);
                if (y <= z + 1e-6) highest = Math.max(highest, y);
              }
            }
          }
        }
      }
      return z - highest;
    };

    const checkPrintable = (
      label: string,
      section: CrossSection,
      supports: CrossSection[],
      supportPolys: [number, number][][][],
      options: { bridged?: CrossSection; checkFirstLine?: boolean; growth?: number; air?: number } = {},
    ) => {
      const bounds = section.bounds();
      let prev: [number, number][] = [];
      let checkedFirst = false;
      for (let z = bounds.min[1] + layer / 2; z <= bounds.max[1]; z += layer) {
        const current = sliceIntervals(section, z);
        if (!checkedFirst && current.length > 0) {
          checkedFirst = true;
          if (options.checkFirstLine !== false) {
            const minWidth = Math.min(...current.map(([a, b]) => b - a));
            expect(minWidth, `${label} first layer width at z=${z.toFixed(2)}`).toBeGreaterThanOrEqual(minFirstLine);
          }
        }
        const bridged = options.bridged ? sliceIntervals(options.bridged, z) : [];
        const limit = options.air ?? maxAirBelow;
        const isBridged = (o: number) => bridged.some(([a, b]) => o >= a - 1e-4 && o <= b + 1e-4);
        for (const [a, b] of current) {
          const below = prev.filter(([pa, pb]) => pb >= a - 1e-6 && pa <= b + 1e-6);
          if (below.length === 0) {
            for (let k = 0; k <= 4; k += 1) {
              const o = a + ((b - a) * k) / 4;
              if (isBridged(o)) continue;
              const air = airBelow(o, z, supports, supportPolys);
              expect(air, `${label} island at z=${z.toFixed(2)}, o=${o.toFixed(2)}`).toBeLessThanOrEqual(limit);
            }
          } else {
            const prevLeft = Math.min(...below.map(([pa]) => pa));
            const prevRight = Math.max(...below.map(([, pb]) => pb));
            if (prevLeft - a > (options.growth ?? layer) + 0.02 && !isBridged(a)) {
              const air = airBelow(a, z, supports, supportPolys);
              expect(air, `${label} left overhang at z=${z.toFixed(2)}, o=${a.toFixed(2)}`).toBeLessThanOrEqual(limit);
            }
            if (b - prevRight > layer + 0.02 && !isBridged(b)) {
              const air = airBelow(b, z, supports, supportPolys);
              expect(air, `${label} right overhang at z=${z.toFixed(2)}, o=${b.toFixed(2)}`).toBeLessThanOrEqual(limit);
            }
          }
        }
        prev = current;
      }
    };

    for (const width of WIDTHS) {
      for (const clamp of CLAMPS) {
        const created: { delete?: () => void }[] = [];
        const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
        try {
          const measures = lidDrawLatchMeasures(width, clamp);
          const parts = lidDrawLatchSections(kernel, measures, created);
          const pin = keep(keep(kernel.CrossSection.circle(measures.pin, 48)).translate(measures.pivot));
          const wall = keep(keep(kernel.CrossSection.square([10, 100])).translate([-10, -80]));
          const pinPolys = pin.toPolygons() as [number, number][][];
          const restPolys = parts.rest.toPolygons() as [number, number][][];
          const wallPolys = wall.toPolygons() as [number, number][][];
          const leverMiddlePolys = parts.leverMiddle.toPolygons() as [number, number][][];

          const supportPolys = parts.hookSupport.toPolygons() as [number, number][][];
          // The loose support under the hook's tip prints on the lever's ring, and the hook prints on it.
          checkPrintable(`w=${width} c=${clamp} support`, parts.hookSupport, [parts.leverMiddle, pin], [leverMiddlePolys, pinPolys]);
          checkPrintable(`w=${width} c=${clamp} link`, parts.link, [parts.leverMiddle, parts.hookSupport, pin, parts.rest], [leverMiddlePolys, supportPolys, pinPolys, restPolys]);
          checkPrintable(`w=${width} c=${clamp} leverSide`, parts.leverSide, [parts.rest, pin], [restPolys, pinPolys]);
          checkPrintable(`w=${width} c=${clamp} leverMiddle`, parts.leverMiddle, [parts.rest, pin], [restPolys, pinPolys], { bridged: parts.leverSide });
          // The rest joins the box wall (o <= 0) and rises at 45 degrees from it.
          checkPrintable(`w=${width} c=${clamp} rest`, parts.rest, [wall], [wallPolys], { checkFirstLine: false });
        } finally {
          Array.from(new Set(created)).forEach((value) => value.delete?.());
        }
      }
    }
  });

  it("keeps the loose support apart from every part, and the hook still goes onto the lid's pin once it is out", async () => {
    const kernel = await Module();
    kernel.setup();
    const STEP = 3, LEVER_STEPS = 60, LINK_STEPS = 120;
    for (const width of [MIN_LID_DRAW_WIDTH, 12, 20, MAX_LID_DRAW_WIDTH]) {
      const created: { delete?: () => void }[] = [];
      const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
      try {
        const m = lidDrawLatchMeasures(width, 0.2);
        const parts = lidDrawLatchSections(kernel, m, created);
        const area = (a: CrossSection, b: CrossSection) => {
          const both = a.intersect(b);
          const value = both.area();
          both.delete();
          return value;
        };
        const apart = (a: CrossSection, b: CrossSection) => area(keep(a.offset(DRAW_LATCH_SUPPORT_GAP / 2 - 1e-3, "Round")), keep(b.offset(DRAW_LATCH_SUPPORT_GAP / 2 - 1e-3, "Round")));
        for (const other of [parts.leverSide, parts.leverMiddle, parts.link]) expect(apart(parts.hookSupport, other)).toBe(0);
        expect(parts.hookSupport.numContour()).toBe(1);

        // The lever and the link turned in every way they can, seen from the side: from the printed pose without the
        // lid, then from far away back towards the lid's pin, the support pulled out.
        const fixed = keep(keep(keep(kernel.CrossSection.square([40, 90])).translate([-40, -70])).add(parts.rest));
        const lidPin = keep(keep(kernel.CrossSection.circle(Math.max(0.3, m.pin - 0.5), 48)).translate([m.out, 0]));
        const turned = (section: CrossSection, angle: number) => keep(keep(keep(section.translate([-m.pivot[0], -m.pivot[1]])).rotate(angle)).translate(m.pivot));
        const levers = Array.from({ length: LEVER_STEPS }, (_, t) => turned(parts.leverMiddle, t * STEP));
        const leverFree = Array.from({ length: LEVER_STEPS }, (_, t) => area(turned(parts.leverMiddle, t * STEP), fixed) < 0.05 && area(turned(parts.leverSide, t * STEP), fixed) < 0.05);
        const crossPin = (t: number): [number, number] => {
          const a = (t * STEP * Math.PI) / 180, dx = m.link[0] - m.pivot[0], dz = m.link[1] - m.pivot[1];
          return [m.pivot[0] + dx * Math.cos(a) - dz * Math.sin(a), m.pivot[1] + dx * Math.sin(a) + dz * Math.cos(a)];
        };
        const hookFromPin = (t: number, p: number) => {
          const [o, z] = crossPin(t), b = (p * STEP * Math.PI) / 180, hx = m.hook[0] - m.link[0], hz = m.hook[1] - m.link[1];
          return Math.hypot(o + hx * Math.cos(b) - hz * Math.sin(b) - m.out, z + hx * Math.sin(b) + hz * Math.cos(b));
        };
        let pinThere = false;
        const known = new Map<string, boolean>();
        const free = (t: number, p: number) => {
          const key = `${t},${p},${pinThere}`;
          let value = known.get(key);
          if (value === undefined) {
            value = leverFree[t];
            if (value) {
              const a = parts.link.translate([-m.link[0], -m.link[1]]), b = a.rotate(p * STEP), moved = b.translate(crossPin(t));
              value = area(moved, levers[t]) < 0.05 && area(moved, fixed) < 0.05 && (!pinThere || area(moved, lidPin) < 0.02);
              a.delete();
              b.delete();
              moved.delete();
            }
            known.set(key, value);
          }
          return value;
        };
        const reach = (starts: [number, number][]) => {
          const seen = new Set(starts.map(String));
          const queue = [...starts];
          for (let index = 0; index < queue.length; index += 1) {
            const [t, p] = queue[index];
            for (const [dt, dp] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
              const u = t + dt, q = (p + dp + LINK_STEPS) % LINK_STEPS;
              if (u < 0 || u >= LEVER_STEPS || seen.has(`${u},${q}`)) continue;
              seen.add(`${u},${q}`);
              if (free(u, q)) queue.push([u, q]);
            }
          }
          return queue;
        };
        expect(free(0, 0)).toBe(true);
        const printed = reach([[0, 0]]);
        expect(Math.max(...printed.map(([t]) => t)) * STEP, `w=${width} lever opens`).toBeGreaterThanOrEqual(120);
        pinThere = true;
        const far = printed.filter(([t, p]) => hookFromPin(t, p) > m.cheekRadius + m.pin + 5 && free(t, p));
        const hooked = reach(far).filter(([t, p]) => hookFromPin(t, p) < m.play + 0.45);
        expect(Math.min(...hooked.map(([t]) => t * STEP)), `w=${width} hooks on`).toBeLessThanOrEqual(60);
      } finally {
        Array.from(new Set(created)).forEach((value) => value.delete?.());
      }
    }
  }, 120_000);

  it("makes the loose support of lines a printer can lay, in one piece from the foot up (#3166)", async () => {
    const kernel = await Module();
    kernel.setup();
    for (let width = MIN_LID_DRAW_WIDTH; width <= MAX_LID_DRAW_WIDTH; width += 1) {
      for (const clamp of CLAMPS) {
        const created: { delete?: () => void }[] = [];
        try {
          const support = lidDrawLatchSections(kernel, lidDrawLatchMeasures(width, clamp), created).hookSupport;
          const bounds = support.bounds();
          // Below the last layer, the tip of the round end, every layer is wide enough for an extrusion line.
          for (let z = bounds.min[1] + 0.1; z < bounds.max[1] - 0.2; z += 0.2) {
            const slab = kernel.CrossSection.square([40, 0.002]);
            const moved = slab.translate([-10, z]);
            const cut = support.intersect(moved);
            const pieces = cut.decompose();
            expect(pieces.length, `w=${width} c=${clamp} z=${z.toFixed(2)} pieces`).toBeLessThanOrEqual(1);
            for (const piece of pieces) {
              const box = piece.bounds();
              expect(box.max[0] - box.min[0], `w=${width} c=${clamp} z=${z.toFixed(2)}`).toBeGreaterThanOrEqual(0.42);
              piece.delete();
            }
            cut.delete();
            moved.delete();
            slab.delete();
          }
        } finally {
          Array.from(new Set(created)).forEach((value) => value.delete?.());
        }
      }
    }
  });

  it("puts the loose support into the levers' body as a piece of its own, one per latch (#3166)", async () => {
    const kernel = await Module();
    kernel.setup();
    // A box 90 x 60 x 40, y up, open at the top with 3 mm walls.
    const outer = kernel.Manifold.cube([90, 40, 60], false);
    const inner = kernel.Manifold.cube([84, 40, 54], false).translate([3, 3, 3]);
    const box = outer.subtract(inner);
    const result = lidForSolid(kernel, box, normalizeLidOptions({ latchStyle: "draw", latches: 1, latchSides: "front" }));
    if ("error" in result) throw new Error(result.error.code);
    const parts = result.latch!.clips!;
    const pieces = parts.decompose();
    // The lever, the link and the support, none of them touching another; only the lever is held, by its break-off tabs.
    expect(pieces.length).toBe(3 * result.latch!.count);
    const body = result.latch!.body;
    const held = pieces.map((piece) => piece.intersect(body).volume()).filter((volume) => volume > 1e-6);
    expect(held.length).toBe(result.latch!.count);
    for (const volume of held) expect(volume).toBeLessThan(DRAW_LATCH_TABS_OVERLAP);
    const places = parts.intersect(body).decompose();
    expect(places.length).toBe(4 * result.latch!.count);
    for (const place of places) expect(place.volume()).toBeLessThan(DRAW_LATCH_TAB_OVERLAP);

    // The clearance check does not take the tabs for an overlap, but still finds the levers run into the box.
    const shapeOf = (solid: typeof parts, id: string) => {
      const mesh = solid.getMesh();
      const positions = new Float32Array(mesh.triVerts.length * 3);
      mesh.triVerts.forEach((vertex, index) => positions.set(mesh.vertProperties.subarray(vertex * mesh.numProp, vertex * mesh.numProp + 3), index * 3));
      return clearanceMeshShape(id, id, "#d97813", positions)!;
    };
    const boxShape = shapeOf(box.add(body), "box-1");
    const fine = await checkClearance([boxShape, shapeOf(parts, "box-1-latch-levers-1")]);
    expect(fine.overlaps).toEqual([]);
    const pushed = await checkClearance([boxShape, shapeOf(parts.translate([0, 0, -1]), "box-1-latch-levers-1")]);
    expect(pushed.overlaps.length).toBeGreaterThan(0);
    const nudged = await checkClearance([boxShape, shapeOf(parts.translate([0, 0, -0.1]), "box-1-latch-levers-1")]);
    expect(nudged.overlaps.length).toBeGreaterThan(0);
    // Scaled as a whole, the tabs grow along; levers pushed into the box are an overlap there as well.
    for (const percent of [80, 110, 200]) {
      const scaled = (list: ReturnType<typeof shapeOf>[]) => {
        const { patches } = scaleShapesByPercent(list, percent, "together", () => 5000);
        return list.map((shape) => ({ ...shape, ...patches.find((entry) => entry.id === shape.id)!.patch }));
      };
      const both = [boxShape, shapeOf(parts, "box-1-latch-levers-1")];
      expect((await checkClearance(scaled(both))).overlaps, `${percent} %`).toEqual([]);
      const inGroup = { ...both[1], id: "grouped-boolean-1", groupedShapes: [both[1]] };
      expect((await checkClearance(scaled([both[0], inGroup]), { splitParts: false })).overlaps, `${percent} %, in a group`).toEqual([]);
      const plain = groupedShape([both[1], shapeOf(kernel.Manifold.cube([5, 5, 5], true).translate([200, 5, 0]), "far-1")]);
      expect((await checkClearance(scaled([both[0], plain]), { splitParts: false })).overlaps, `${percent} %, in a plain group`).toEqual([]);
      // Cut by a loose hole that takes a corner of the levers' surroundings, they are a new mesh and still known.
      const [bigBox, bigLevers] = scaled(both);
      const drill = { ...bigLevers, id: "hole-1", kind: "cylinder" as const, importedMesh: undefined, hole: true, width: 1, depth: 1, size: 1, height: 1, elevation: bigLevers.elevation + bigLevers.height - 0.5 };
      expect((await checkClearance(await clearanceCheckShapes([bigBox, bigLevers, drill]))).overlaps, `${percent} %, cut by a hole`).toEqual([]);
      const pressed = scaled([both[0], shapeOf(parts.translate([0, 0, -1]), "box-1-latch-levers-1")]);
      expect((await checkClearance(pressed)).overlaps.length, `${percent} %, pushed in`).toBeGreaterThan(0);
    }
    // Grouped with something, the levers are still known by what is in the group.
    const levers = shapeOf(parts, "box-1-latch-levers-1");
    const grouped = await checkClearance([boxShape, { ...levers, id: "grouped-boolean-1", groupedShapes: [levers] }], { splitParts: false });
    expect(grouped.overlaps).toEqual([]);
    // Also after a loose hole has cut something else off that group, and with the box known by its latch's blocks only.
    const beside = shapeOf(kernel.Manifold.cube([10, 10, 10], true).translate([200, 5, 0]), "beside");
    const both = { ...shapeOf(parts.add(kernel.Manifold.cube([10, 10, 10], true).translate([200, 5, 0])), "grouped-boolean-2"), groupedShapes: [levers, beside] };
    const hole = { ...shapeOf(kernel.Manifold.cube([4, 40, 4], true).translate([200, 5, 0]), "hole-1"), hole: true };
    const joined = { ...boxShape, id: "grouped-mesh-3", groupedShapes: [shapeOf(body, "box-1-latch-blocks-1")] };
    expect((await checkClearance([joined, both, hole])).overlaps).toEqual([]);
    // The same places shared with a body that is not its box count.
    expect((await checkClearance([{ ...boxShape, id: "box-7" }, levers])).overlaps.length).toBeGreaterThan(0);
    // Another body that grazes the levers is no box that holds them.
    const levBox = parts.boundingBox();
    const middle = [(levBox.min[0] + levBox.max[0]) / 2, levBox.min[1], (levBox.min[2] + levBox.max[2]) / 2];
    const graze = kernel.Manifold.cube([100, 1, 100], true).translate([middle[0], middle[1] - 0.5 + 0.005, middle[2]]);
    expect(graze.intersect(parts).volume()).toBeGreaterThan(0.01);
    const grazed = await checkClearance([levers, shapeOf(graze, "box-9")]);
    expect(grazed.overlaps.length).toBeGreaterThan(0);
    const other = await checkClearance([boxShape, shapeOf(parts, "box-2")]);
    expect(other.overlaps.length).toBeGreaterThan(0);
  });

  it("holds the lever with break-off tabs from its first layer until its pin holds it (#3166)", async () => {
    const kernel = await Module();
    kernel.setup();
    for (let width = MIN_LID_DRAW_WIDTH; width <= MAX_LID_DRAW_WIDTH; width += 1) {
      const created: { delete?: () => void }[] = [];
      const keep = <T extends { delete?: () => void }>(value: T) => (created.push(value), value);
      try {
        const m = lidDrawLatchMeasures(width, 0.2);
        const parts = lidDrawLatchSections(kernel, m, created);
        for (const recede of [0, 2]) {
          const tab = parts.wallTab(recede);
          const bite = keep(tab.intersect(parts.leverSide)).bounds();
          // It meets the lever over two layers at least, and is small enough to snap.
          expect(bite.max[1] - bite.min[1], `w=${width}`).toBeGreaterThanOrEqual(0.4);
          expect(bite.max[1] - bite.min[1], `w=${width}`).toBeLessThanOrEqual(0.7);
          // Above the foot and below the cross pin, so the two tabs keep the lever from leaning.
          expect(bite.min[1] - m.handleBottom).toBeGreaterThan(3);
          expect(bite.max[1]).toBeLessThan(m.link[1]);
          expect(tab.bounds().min[0]).toBeCloseTo(-0.4 - recede, 6);
          // It touches nothing that turns but the lever.
          for (const other of [parts.link, parts.hookSupport]) expect(keep(tab.intersect(other)).area()).toBe(0);
        }
        expect(keep(parts.footTab.intersect(parts.leverSide)).area()).toBeGreaterThan(0.04);
        expect(keep(parts.footTab.intersect(parts.rest)).area()).toBeGreaterThan(0.04);
        // The tab is thinner than the plate it holds, and the link's slot stays free beside it.
        expect(DRAW_LATCH_TAB_WIDTH).toBeLessThan(m.plate);
      } finally {
        Array.from(new Set(created)).forEach((value) => value.delete?.());
      }
    }
  });
});

