import ManifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_ENERGY_CHAIN,
  energyChainEndReach,
  energyChainLength,
  energyChainSpec,
  energyChainSpiral,
  linksForLength,
  MAX_CHAIN_TOTAL_MM,
  maxChainLinks,
  normalizeEnergyChain,
} from "@/lib/energyChain";
import { energyChainLayout, energyChainPieces, placedChainPiece, type ChainPieces, type ChainPlacement } from "@/lib/energyChainGeometry";
import { energyChainShape, regeneratedEnergyChainShape } from "@/lib/editorEnergyChain";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { EnergyChainSettings, WorkplaneShape } from "@/types/layerling";

/*
 * The energy chain (Discussion #2032): the 10 x 15 link that was printed and worked, with its beak stop, preload and
 * pin play, the 15 x 20 scaled from it, the end pieces with their doors, and the spiral it is printed in.
 */

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: async () => manifold.runtime }));

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

const settings = (patch: Partial<EnergyChainSettings>) => normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, ...patch })!;

function solid(positions: Float32Array): Manifold {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

describe("energy chain settings", () => {
  it("keeps the settings whole and inside their limits", () => {
    expect(normalizeEnergyChain(null)).toBeNull();
    expect(normalizeEnergyChain({ size: "nope" as never, links: 1, windows: "yes" as never, ends: undefined, pinPlay: 9 })).toEqual({ size: "10x15", links: 2, windows: false, ends: true, pinPlay: 0.4 });
    expect(settings({ pinPlay: 0.27 }).pinPlay).toBe(0.25);
    expect(settings({ pinPlay: 0.05 }).pinPlay).toBe(0.2);
    // An old chain saved before the pin play keeps the printed one.
    expect(normalizeEnergyChain({ size: "15x20", links: 10, windows: true, ends: false } as EnergyChainSettings)!.pinPlay).toBe(0.3);
  });

  it("is at most 1.5 m long, measured between the end pieces' outer edges or from end to end", () => {
    expect([maxChainLinks("10x15", true), maxChainLinks("10x15", false), maxChainLinks("15x20", true), maxChainLinks("15x20", false)]).toEqual([71, 74, 46, 49]);
    for (const size of ["10x15", "15x20"] as const) {
      for (const ends of [true, false]) {
        const spec = energyChainSpec({ size });
        expect(energyChainLength(spec, maxChainLinks(size, ends), ends)).toBeLessThanOrEqual(MAX_CHAIN_TOTAL_MM);
        expect(energyChainLength(spec, maxChainLinks(size, ends) + 1, ends)).toBeGreaterThan(MAX_CHAIN_TOTAL_MM);
      }
    }
    // 10 x 15: 20 mm a link, 36.5 mm each end piece reaches past its joint, 7.5 + 10 without them.
    const spec = energyChainSpec({ size: "10x15" });
    expect(energyChainEndReach(spec)).toBe(36.5);
    expect(energyChainLength(spec, 20, true)).toBe(473);
    expect(energyChainLength(spec, 20, false)).toBe(417.5);
    expect(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 500 })!.links).toBe(71);
  });

  it("takes a length in mm as the nearest whole number of links", () => {
    expect(linksForLength("10x15", true, 1000)).toBe(46);
    expect(linksForLength("10x15", true, 5)).toBe(2);
    expect(linksForLength("10x15", true, 99999)).toBe(71);
    expect(linksForLength("15x20", false, 1000)).toBe(32);
  });
});

describe("energy chain sizes", () => {
  it("scales the 10 x 15 to 15 x 20: 1.5 times seen from the side, 20/15 across, the same angles", () => {
    const small = energyChainSpec({ size: "10x15" });
    const large = energyChainSpec({ size: "15x20" });
    expect([small.h, small.H, small.P, small.Ro, small.W, small.pinD, small.bendRadius]).toEqual([10, 15, 20, 7.5, 23, 5.5, 18]);
    expect(large.P).toBeCloseTo(30, 9);
    expect(large.bendRadius).toBeCloseTo(27, 9);
    expect(large.W).toBeCloseTo((23 * 20) / 15, 9);
    expect(large.pinD).toBeCloseTo(8.25, 9);
    expect([large.thetaMax, large.th0, large.th1, large.preload, large.beakAngle]).toEqual([small.thetaMax, small.th0, small.th1, small.preload, small.beakAngle]);
    // The 15 x 20's screw holes are M4.
    expect([small.end.hole, large.end.hole]).toEqual([3.4, 4.5]);
  });

  it("keeps the hole and thins or thickens the pin with its play, the straight stop following", () => {
    for (const [pinPlay, pinD, preload] of [[0.2, 5.7, 1.5], [0.3, 5.5, 2.1], [0.4, 5.3, 2.7]] as const) {
      const spec = energyChainSpec({ size: "10x15", pinPlay });
      expect(spec.pinD).toBeCloseTo(pinD, 9);
      expect(spec.pinD + 2 * spec.pinPlay).toBeCloseTo(6.1, 9);
      expect(spec.preload).toBeCloseTo(preload, 9);
    }
  });

  it("lays the links one pitch apart on a spiral whose joints bend between the stops", () => {
    const spec = energyChainSpec({ size: "10x15" });
    for (const ends of [false, true]) {
      const pins = energyChainSpiral(spec, 74, ends);
      const angles = pins.slice(1).map(([x, y], i) => Math.atan2(y - pins[i][1], x - pins[i][0]));
      pins.slice(1).forEach(([x, y], i) => expect(Math.hypot(x - pins[i][0], y - pins[i][1])).toBeCloseTo(spec.P, 6));
      const bends = angles.slice(1).map((a, i) => ((((a - angles[i]) * 180) / Math.PI + 540) % 360) - 180);
      expect(Math.max(...bends)).toBeLessThanOrEqual(spec.th1);
      expect(Math.min(...bends)).toBeGreaterThanOrEqual(spec.preload + 1);
    }
  });
});

describe("energy chain joints", () => {
  // A joint of two pieces, the second turned `angle` degrees about the first one's front pin, its hole moved (dx, dy) about the pin.
  const placeSecond = (b: Manifold, P: number, angle: number, dx = 0, dy = 0) => {
    const rotated = b.rotate([0, 0, angle]);
    const placed = rotated.translate([P + dx, dy, 0]);
    rotated.delete();
    return placed;
  };
  const intersectionVolume = (a: Manifold, placed: Manifold) => {
    const common = a.intersect(placed);
    const vol = common.volume();
    common.delete();
    return vol;
  };

  for (const size of ["10x15", "15x20"] as const) {
    for (const pinPlay of [0.2, 0.3, 0.4]) {
      it(`${size}, ${pinPlay} mm pin play: stops past straight and at the smallest radius, free between, never past straight however the pin sits`, async () => {
        const spec = energyChainSpec({ size, pinPlay });
        const pieces = await energyChainPieces(runtime, spec, false);
        const link = solid(pieces.meshes.link);
        const rawStart = solid(pieces.meshes.start);
        const start = rawStart.translate([spec.P, 0, 0]);
        rawStart.delete();
        const end = solid(pieces.meshes.end);
        try {
          expect(link.decompose()).toHaveLength(1);
          const checkAngle = (angle: number, predicate: (vol: number) => void, dx = 0, dy = 0) => {
            const placedLink = placeSecond(link, spec.P, angle, dx, dy);
            const placedEnd = placeSecond(end, spec.P, angle, dx, dy);
            try {
              predicate(intersectionVolume(link, placedLink));
              predicate(intersectionVolume(start, placedLink));
              predicate(intersectionVolume(link, placedEnd));
            } finally {
              placedLink.delete();
              placedEnd.delete();
            }
          };
          // Free from the preload to the largest bend.
          for (let angle = spec.preload + 0.2; angle <= spec.thetaMax - 0.2; angle += 2) {
            checkAngle(angle, (v) => expect(v).toBeLessThan(0.02));
          }
          // Held by the beak past the preload, and at the largest bend.
          checkAngle(spec.preload - 0.5, (v) => expect(v).toBeGreaterThan(0.02));
          checkAngle(spec.thetaMax + 0.5, (v) => expect(v).toBeGreaterThan(0.02));
          // Straight (0 degrees) cannot be reached even with the pin lying anywhere up in its hole.
          const r = spec.pinPlay - 0.001;
          for (const direction of [60, 90, 120]) {
            const radians = (direction * Math.PI) / 180;
            checkAngle(0, (v) => expect(v).toBeGreaterThan(0.02), r * Math.cos(radians), r * Math.sin(radians));
          }
        } finally {
          link.delete();
          start.delete();
          end.delete();
        }
      }, 180000);
    }
  }

  it("cuts windows in the light chain's side walls only", async () => {
    const spec = energyChainSpec({ size: "10x15" });
    const closed = solid((await energyChainPieces(runtime, spec, false)).meshes.link);
    const light = solid((await energyChainPieces(runtime, spec, true)).meshes.link);
    expect(light.volume()).toBeLessThan(closed.volume() - 100);
    expect(light.subtract(closed).volume()).toBeLessThan(1e-3);
  }, 60000);
});

describe("energy chain end pieces and doors", () => {
  for (const size of ["10x15", "15x20"] as const) {
    it(`${size}: the door sits in both end pieces' grooves without touching them and slides off its free end`, async () => {
      const spec = energyChainSpec({ size });
      const pieces = await energyChainPieces(runtime, spec, false);
      const door = solid(pieces.meshes.door);
      const e = spec.end;
      // The pin end piece (pins at the origin): its U reaches back from the joint; the door from its free end in.
      const startFree = spec.P - spec.Ro - e.gap - e.length - spec.P;
      const start = solid(pieces.meshes.start);
      const hole = solid(pieces.meshes.end);
      const holeFree = spec.Ro + e.gap + e.length;
      const placements: Array<[Manifold, Manifold, number]> = [[start, door.translate([startFree, 0, 0]), -1], [hole, door.translate([holeFree - e.doorLength, 0, 0]), 1]];
      for (const [piece, placed, out] of placements) {
        expect(piece.intersect(placed).volume()).toBeLessThan(1e-3);
        for (let shift = 1; shift <= e.doorLength + 2; shift += 1) expect(piece.intersect(placed.translate([out * shift, 0, 0])).volume()).toBeLessThan(1e-3);
        // Held across: it cannot come off sideways or out of the open side.
        expect(piece.intersect(placed.translate([0, -1, 0])).volume()).toBeGreaterThan(0.1);
        expect(piece.intersect(placed.translate([0, 0, 1])).volume()).toBeGreaterThan(0.1);
      }
      // Four countersunk screw holes through the U's base.
      expect(start.genus()).toBeGreaterThanOrEqual(4);
      expect(hole.genus()).toBeGreaterThanOrEqual(4);
    }, 120000);
  }
});

describe("energy chain on the plate", () => {
  // Reuse one merged Manifold per piece kind and place it rigidly, instead of rebuilding 75 identical meshes per plate.
  function withPlacedSolids<T>(spec: ReturnType<typeof energyChainSpec>, pieces: ChainPieces, placements: ChainPlacement[], run: (solids: Manifold[]) => T): T {
    const bases = new Map<ChainPlacement["piece"], Manifold>();
    const verified = new Set<ChainPlacement["piece"]>();
    const placed: Manifold[] = [];
    try {
      for (const place of placements) {
        if (place.upright) {
          placed.push(solid(placedChainPiece(spec, pieces.meshes[place.piece], place)));
          continue;
        }
        let base = bases.get(place.piece);
        if (!base) {
          base = solid(pieces.meshes[place.piece]);
          bases.set(place.piece, base);
        }
        const rotated = base.rotate([0, 0, place.angle]);
        const transformed = rotated.translate([place.x, place.y, 0]);
        rotated.delete();
        if (!verified.has(place.piece)) {
          verified.add(place.piece);
          const direct = solid(placedChainPiece(spec, pieces.meshes[place.piece], place));
          try {
            const a = direct.boundingBox(), b = transformed.boundingBox();
            for (let axis = 0; axis < 3; axis++) {
              expect(Math.abs(a.min[axis] - b.min[axis])).toBeLessThan(1e-3);
              expect(Math.abs(a.max[axis] - b.max[axis])).toBeLessThan(1e-3);
            }
            expect(Math.abs(direct.volume() - transformed.volume())).toBeLessThan(1e-2);
          } finally {
            direct.delete();
          }
        }
        placed.push(transformed);
      }
      return run(placed);
    } finally {
      for (const piece of placed) piece.delete();
      for (const base of bases.values()) base.delete();
    }
  }

  function overlapping(solids: Manifold[]) {
    const boxes = solids.map((piece) => piece.boundingBox());
    const found: Array<[number, number]> = [];
    for (let i = 0; i < solids.length; i++) {
      for (let j = i + 1; j < solids.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.max[0] < b.min[0] || b.max[0] < a.min[0] || a.max[1] < b.min[1] || b.max[1] < a.min[1]) continue;
        const common = solids[i].intersect(solids[j]);
        const vol = common.volume();
        common.delete();
        if (vol > 1e-3) found.push([i, j]);
      }
    }
    return found;
  }

  for (const [size, links, ends] of [["10x15", 71, true], ["10x15", 74, false], ["15x20", 12, true], ["15x20", 2, true]] as const) {
    it(`${size}, ${links} links${ends ? " with end pieces" : ""}: nothing touches anything else, all on the bed`, async () => {
      const spec = energyChainSpec({ size });
      const pieces = await energyChainPieces(runtime, spec, false);
      const layout = energyChainLayout(spec, links, ends, pieces.hulls, { width: 256, depth: 256 });
      expect(layout.placements.filter((place) => place.piece === "link")).toHaveLength(links);
      expect(layout.placements.filter((place) => place.piece === "door")).toHaveLength(ends ? 2 : 0);
      withPlacedSolids(spec, pieces, layout.placements, (solids) => {
        expect(overlapping(solids)).toEqual([]);
        for (const piece of solids) expect(Math.abs(piece.boundingBox().min[2])).toBeLessThan(1e-4);
      });
    }, 240000);
  }

  it("fits 1.5 m of 10 x 15 with its end pieces and doors on a 256 mm plate", async () => {
    const spec = energyChainSpec({ size: "10x15" });
    const pieces = await energyChainPieces(runtime, spec, false);
    const layout = energyChainLayout(spec, 71, true, pieces.hulls, { width: 256, depth: 256 });
    expect(layout.width).toBeLessThanOrEqual(256);
    expect(layout.depth).toBeLessThanOrEqual(256);
  }, 60000);
});

describe("energy chain in the editor", () => {
  it("is a group of exact pieces that keeps its settings, name, colour and finish when made again", async () => {
    const chain = await energyChainShape(settings({ links: 3 }));
    expect(chain.energyChain).toEqual(settings({ links: 3 }));
    expect(chain.groupedShapes!.map((part) => part.energyChainPart!.piece).sort()).toEqual(["door", "door", "end", "link", "link", "link", "start"]);
    const styled: WorkplaneShape = { ...chain, color: "#123456", name: "My chain", listFolder: "Workshop", finish: "matte", x: 40, z: -20 };
    const again = await regeneratedEnergyChainShape(styled, settings({ links: 5, size: "15x20", windows: true }));
    expect([again.id, again.name, again.color, again.listFolder, again.finish, again.x, again.z]).toEqual([chain.id, "My chain", "#123456", "Workshop", "matte", 40, -20]);
    expect(again.groupedShapes!.filter((part) => part.energyChainPart!.piece === "link")).toHaveLength(5);
  }, 120000);

  it("goes into a .lyl file and comes back whole", async () => {
    const chain = await energyChainShape(settings({ links: 2, size: "15x20", pinPlay: 0.35, windows: true }));
    const now = Date.now();
    const bytes = await exportLylProject({ projectName: "chain", createdAt: now, modifiedAt: now, shapes: [chain], history: [], historyIndex: 0, assets: [] } as never);
    const back = (await importLylProject(bytes)) as unknown as { shapes: WorkplaneShape[] };
    expect(back.shapes[0].energyChain).toEqual(chain.energyChain);
    expect(back.shapes[0].groupedShapes!.map((part) => part.energyChainPart!.piece)).toEqual(chain.groupedShapes!.map((part) => part.energyChainPart!.piece));
  }, 120000);
});
