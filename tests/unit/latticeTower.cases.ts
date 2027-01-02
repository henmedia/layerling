// The tests of latticeTower.part1.test.ts to part5.test.ts, which share them out via partOfTests.ts.
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 44, 99, 100, 101]);
import type { WorkplaneShape } from "@/types/layerling";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshForShape } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { guideSectionForShape } from "@/lib/guideLinks";
import { isLatticeTowerChoice, LATTICE_TOWER_CHOICES, LATTICE_TOWER_KEYS, LATTICE_TOWER_LIMITS, LATTICE_TOWER_MAX_BAYS, LATTICE_TOWER_PARTS, latticeTowerLayout, latticeTowerNaturalSize, latticeTowerScalePatch, latticeTowerSettings, withLatticeTowerScale, type LatticeTowerFields, type LatticeTowerNumberKey } from "@/lib/latticeTower";
import { latticeTowerSettingsPatch, latticeTowerUpdatePatch } from "@/lib/latticeTowerEdit";
import { createLatticeTowerGeometry, latticeTowerTriangles } from "@/lib/latticeTowerGeometry";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { localizedError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
// @ts-expect-error the tool list is a plain .mjs module
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { LATTICE_TOWER_CASES } from "./latticeTowerCases";

// The lattice tower of Discussion #3211: the parts of an antenna mast that fit on each other.

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

/** The part as the kernel sees it: closed, in one or more pieces. */
function solidOf(positions: Float32Array) {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

describe("the lattice tower's mesh", () => {
  it.each(LATTICE_TOWER_CASES)("%s is one closed body that fills its box", (_name, fields) => {
    const solid = solidOf(latticeTowerTriangles(fields));
    expect(solid.status()).toBe("NoError");
    expect(solid.decompose()).toHaveLength(1);
    expect(solid.volume()).toBeGreaterThan(0);
    const box = createLatticeTowerGeometry(fields).boundingBox!;
    const { width, depth, height } = latticeTowerNaturalSize(fields);
    for (const [value, wanted] of [[box.min.x, -width / 2], [box.max.x, width / 2], [box.min.z, -depth / 2], [box.max.z, depth / 2], [box.min.y, 0], [box.max.y, height]]) expect(value).toBeCloseTo(wanted, 3);
  });

  it("has no bodies that only touch along an edge where braces cross", () => {
    const touching = (fields: LatticeTowerFields) => {
      const at = latticeTowerTriangles(fields);
      const corner = (i: number) => [at[i], at[i + 1], at[i + 2]].map((value) => value.toFixed(4)).join(",");
      const edges = new Map<string, number>();
      for (let i = 0; i < at.length; i += 9) {
        const corners = [corner(i), corner(i + 3), corner(i + 6)];
        if (new Set(corners).size < 3) continue;
        corners.forEach((from, j) => {
          const key = [from, corners[(j + 1) % 3]].sort().join("|");
          edges.set(key, (edges.get(key) ?? 0) + 1);
        });
      }
      return [...edges.values()].filter((count) => count !== 2).length;
    };
    const cross = { towerPlan: "square", towerBracing: "cross", towerPin: 0 } as const;
    for (const fields of [
      { ...cross, towerPart: "top", towerFace: 60, towerLeg: 3, towerBrace: 3, towerHeight: 60, towerBay: 15, towerEnd: 0 },
      { ...cross, towerPart: "section", towerFace: 60, towerLeg: 3, towerBrace: 3, towerHeight: 100, towerBay: 30, towerEnd: 5 },
      { ...cross, towerPart: "section", towerPlan: "triangle", towerFace: 30, towerLeg: 2, towerBrace: 1.5, towerHeight: 50, towerBay: 15, towerEnd: 5 },
      { ...cross, towerPart: "section", towerPlan: "triangle", towerFace: 60, towerLeg: 4, towerBrace: 3, towerHeight: 120, towerBay: 25, towerEnd: 0 },
      { ...cross, towerPart: "section", towerFace: 60, towerFaceTop: 25, towerLeg: 3, towerBrace: 3, towerHeight: 100, towerBay: 30, towerEnd: 0 },
      { ...cross, towerPart: "top", towerPlan: "triangle", towerFace: 40, towerFaceTop: 20, towerLeg: 3, towerBrace: 2, towerHeight: 80, towerBay: 20, towerEnd: 5 },
    ] as LatticeTowerFields[]) expect(touching(fields), JSON.stringify(fields)).toBe(0);
  });

  it("stretches with its box", () => {
    const { width, depth, height } = latticeTowerNaturalSize({});
    const volume = (fields: Parameters<typeof latticeTowerTriangles>[0]) => solidOf(latticeTowerTriangles(fields)).volume();
    expect(volume({ width: width * 2, depth, height: height * 1.5 }) / volume({})).toBeCloseTo(3, 3);
  });

  const everyPart = (["section", "top", "basePlate", "topPlate", "wallBracket"] as const).flatMap((towerPart) => (["triangle", "square"] as const).map((towerPlan) => ({ towerPart, towerPlan })));
  it.each(everyPart)("stays one closed body with every number at either end of its limits: $towerPart, $towerPlan", (part) => {
    for (const key of Object.keys(LATTICE_TOWER_LIMITS) as LatticeTowerNumberKey[]) for (const end of ["min", "max"] as const) {
      const fields = { ...part, towerHeight: 60, [key]: LATTICE_TOWER_LIMITS[key][end] };
      const name = JSON.stringify(fields);
      const solid = solidOf(latticeTowerTriangles(fields));
      expect(solid.status(), name).toBe("NoError");
      expect(solid.decompose().length, name).toBe(1);
      const size = latticeTowerNaturalSize(fields);
      const box = solid.boundingBox();
      [size.width, size.height, size.depth].forEach((wanted, axis) => expect(Math.abs(box.max[axis] - box.min[axis] - wanted), name).toBeLessThan(0.001 * wanted + 0.002));
    }
  }, 60_000);
});

/** The same run of numbers between 0 and 1 every time. */
function numbers(seed: number) {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

describe("the lattice tower at the ends of several limits at once", () => {
  const stays = (fields: LatticeTowerFields) => {
    const name = JSON.stringify(fields);
    const solid = solidOf(latticeTowerTriangles(fields));
    expect(solid.status(), name).toBe("NoError");
    expect(solid.decompose().length, name).toBe(1);
    const { width, depth, height } = latticeTowerNaturalSize(fields);
    const box = solid.boundingBox();
    [[-width / 2, width / 2], [0, height], [-depth / 2, depth / 2]].forEach(([low, high], axis) => {
      const near = 0.001 * (high - low) + 0.002;
      expect(Math.abs(box.min[axis] - low), `${name} axis ${axis}`).toBeLessThan(near);
      expect(Math.abs(box.max[axis] - high), `${name} axis ${axis}`).toBeLessThan(near);
    });
  };

  it("keeps thick braces, leaning legs and ribs inside the box of a low or narrow part", () => {
    stays({ towerPart: "top", towerHeight: 2, towerLeg: 10, towerTaper: 10 });
    stays({ towerPart: "section", towerHeight: 2, towerBrace: 4 });
    stays({ towerPart: "top", towerHeight: 2, towerBrace: 4 });
    stays({ towerPart: "topPlate", towerMargin: 0, towerPipe: 1, towerPipeWall: 10 });
    stays({ towerPart: "wallBracket", towerFace: 0.5, towerLeg: 0.05, towerPlate: 0.05, towerMargin: 0, towerReach: 0.1, towerBracketHeight: 0.05, towerBolt: 0, towerPlay: 2 });
    expect(latticeTowerLayout({ towerHeight: 2, towerBrace: 4, towerPin: 0 }).warnings).toEqual(["narrowed"]);
    expect(latticeTowerLayout({ towerPart: "top", towerHeight: 2, towerLeg: 10, towerPin: 0 }).warnings).toEqual(["narrowed"]);
    expect(latticeTowerLayout({ towerPart: "topPlate", towerMargin: 0, towerPipe: 1, towerPipeWall: 10 }).warnings).toEqual(["narrowed"]);
  });

  it.each([1, 2, 3, 4])("stays one closed body in its box with any mix of settings (run %i)", (run) => {
    const next = numbers(run * 7919);
    let tried = 0;
    while (tried < 60) {
      const fields: Record<string, unknown> = {};
      for (const key of LATTICE_TOWER_KEYS) {
        if (isLatticeTowerChoice(key)) fields[key] = LATTICE_TOWER_CHOICES[key][Math.floor(next() * LATTICE_TOWER_CHOICES[key].length)];
        else {
          // Small and large sizes alike, and now and then exactly a limit.
          const { min, max } = LATTICE_TOWER_LIMITS[key];
          const way = next();
          fields[key] = way < 0.1 ? min : way > 0.95 ? max : Math.max(min, 0.05) * (max / Math.max(min, 0.05)) ** next();
        }
      }
      if (latticeTowerLayout(fields).rods.length > 60) continue;
      stays(fields);
      tried += 1;
    }
  }, 60_000);
});

describe("parts that fit on each other", () => {
  const placed = (fields: LatticeTowerFields, y: number) => solidOf(latticeTowerTriangles(fields)).translate([0, y, 0]);
  const stacks: [string, LatticeTowerFields, LatticeTowerFields, (fields: LatticeTowerFields) => number][] = [
    ["a section on the base plate", { towerPart: "basePlate" }, {}, () => 3],
    ["a section on a section", {}, {}, () => 120],
    ["the top on a section", {}, { towerPart: "top" }, () => 120],
    ["the top plate on a section", {}, { towerPart: "topPlate" }, () => 120],
  ];
  it.each(stacks)("%s: the pins stand in the holes, and the legs meet", (_name, below, above, rise) => {
    for (const towerPlan of ["triangle", "square"] as const) {
      const lower = placed({ ...below, towerPlan }, 0);
      const y = rise(below);
      expect(lower.intersect(placed({ ...above, towerPlan }, y)).volume()).toBeLessThan(1e-3);
      // Pushed a little lower, it is stopped by the leg ends or the plate; moved aside, by the pins.
      expect(lower.intersect(placed({ ...above, towerPlan }, y - 0.1)).volume()).toBeGreaterThan(0.5);
      expect(lower.intersect(placed({ ...above, towerPlan }, y).translate([0.5, 0, 0])).volume()).toBeGreaterThan(0.5);
    }
  });

  it("put the legs of every part at the same places in the box", () => {
    for (const towerPlan of ["triangle", "square"] as const) {
      const section = latticeTowerLayout({ towerPlan });
      for (const towerPart of ["top", "basePlate", "topPlate"] as const) {
        const other = latticeTowerLayout({ towerPlan, towerPart });
        expect(other.legs).toEqual(section.legs);
        expect(other.pins).toEqual(section.pins);
      }
    }
  });
});

describe("the wall bracket", () => {
  /** Where the bracket stands at a tower whose middle is at x = z = 0, as the towerPart description of the MCP tool says it. */
  const besideTower = (fields: LatticeTowerFields) => {
    const { towerLeg, towerPlay, towerPlate } = latticeTowerSettings(fields);
    return (latticeTowerNaturalSize({ ...fields, towerPart: "section" }).depth + latticeTowerNaturalSize({ ...fields, towerPart: "wallBracket" }).depth) / 2 - towerLeg - towerPlay / 2 - towerPlate;
  };

  it.each(["triangle", "square"] as const)("goes round the two front legs where two sections meet: %s", (towerPlan) => {
    const section = solidOf(latticeTowerTriangles({ towerPlan }));
    const mast = section.add(section.translate([0, 120, 0]));
    const fields: LatticeTowerFields = { towerPlan, towerPart: "wallBracket" };
    const at = (x: number, y: number, z: number) => solidOf(latticeTowerTriangles(fields)).translate([x, 120 - 3 + y, besideTower(fields) + z]);
    expect(mast.intersect(at(0, 0, 0)).volume()).toBeLessThan(1e-3);
    // The legs hold it on every side, and the rungs from above and below.
    for (const [x, y, z] of [[0.4, 0, 0], [-0.4, 0, 0], [0, 0, 0.4], [0, 0, -0.4], [0, 4, 0], [0, -4, 0]]) expect(mast.intersect(at(x, y, z)).volume(), `${x} ${y} ${z}`).toBeGreaterThan(0.05);
  });

  it("has its rings where its legs are and the wall as far off as asked", () => {
    const { legs, depth, width, strips, warnings } = latticeTowerLayout({ towerPart: "wallBracket" });
    expect(legs[1].x - legs[0].x).toBeCloseTo(30);
    expect(depth / 2 - legs[0].z).toBeCloseTo(40);
    expect(width).toBeCloseTo(50);
    // The wall's strip, the bar, two arms and two struts.
    expect(strips).toHaveLength(6);
    expect(warnings).toEqual([]);
  });

  it("warns about bolt holes without room and strips made narrower, exactly at the boundary", () => {
    const warnings = (fields: LatticeTowerFields) => latticeTowerLayout({ towerPart: "wallBracket", ...fields }).warnings;
    // A 3.2 mm hole keeps 0.6 mm all round: 4.4 mm of height.
    expect(warnings({ towerBracketHeight: 4.4 })).toEqual([]);
    expect(warnings({ towerBracketHeight: 4.3 })).toEqual(["noBolts"]);
    expect(warnings({ towerMargin: 1 })).toEqual(["noBolts"]);
    expect(warnings({ towerMargin: 1, towerBolt: 0 })).toEqual([]);
    // Thick rings widen the strip, so the holes have their room there again.
    expect(warnings({ towerPlate: 15 })).toEqual([]);
    expect(warnings({ towerPlate: 15.1, towerBolt: 0 })).toEqual(["narrowed"]);
  });

  it("follows the model scale, and is built no thinner than the least thickness", () => {
    const patch = latticeTowerScalePatch({ towerPart: "wallBracket" }, 160);
    expect(patch).toMatchObject({ towerReach: 2.5, towerBracketHeight: 0.375, towerMinRod: 0.8 });
    const small = latticeTowerLayout({ towerPart: "wallBracket", ...patch });
    expect(small.height).toBeCloseTo(0.8);
    expect(small.settings.towerBracketHeight).toBe(0.375);
    expect(small.warnings).toContain("thickened");
    // A ring's hole is never smaller than the leg that goes through it, however close the legs stand.
    for (const towerFace of [0.5, 0.6, 1, 1.2, 1.875, 30]) for (const towerPlay of [0, 0.3, 2]) {
      const { holes, legRadius } = latticeTowerLayout({ towerPart: "wallBracket", towerFace, towerPlay, towerLeg: 100 });
      expect(holes[0].radius, `${towerFace} ${towerPlay}`).toBeGreaterThanOrEqual(legRadius);
    }
  });
});

describe("the lattice tower's measures", () => {
  it("spread the bays evenly, none higher than asked, and never build too many", () => {
    expect(latticeTowerLayout({})).toMatchObject({ bays: 4, bayHeight: 27, height: 126, width: 34, warnings: [] });
    expect(latticeTowerLayout({ towerBay: 27 }).bays).toBe(4);
    expect(latticeTowerLayout({ towerBay: 26.9 }).bays).toBe(5);
    expect(latticeTowerLayout({ towerHeight: 1000, towerBay: 1 }).bays).toBe(LATTICE_TOWER_MAX_BAYS);
  });

  it("give each bracing its rods", () => {
    const braces = (towerBracing: LatticeTowerFields["towerBracing"]) => latticeTowerLayout({ towerBracing, towerPin: 0 }).rods.length - 3;
    // Three faces of four bays: five rungs and four diagonals, five rungs and eight, two rungs and four.
    expect(braces("rungs")).toBe(27);
    expect(braces("cross")).toBe(39);
    expect(braces("zigzag")).toBe(18);
  });

  it("leave the pins out where the legs or the height have no room for them, exactly at the boundary", () => {
    // A 4 mm leg keeps 0.3 mm round the hole: with 0.3 mm play a pin of 3.1 mm is the thickest.
    expect(latticeTowerLayout({ towerPin: 3.1 }).pins?.radius).toBeCloseTo(1.55);
    expect(latticeTowerLayout({ towerPin: 3.2 })).toMatchObject({ pins: null, warnings: ["noPins"], height: 120 });
    expect(latticeTowerLayout({ towerHeight: 7.1, towerEnd: 1 }).pins).not.toBeNull();
    expect(latticeTowerLayout({ towerHeight: 7, towerEnd: 1 }).warnings).toEqual(["noPins"]);
    expect(latticeTowerLayout({ towerPin: 0 })).toMatchObject({ pins: null, warnings: [] });
  });

  it("warn about bolts without room, rods too thin and what was made narrower", () => {
    expect(latticeTowerLayout({ towerPart: "basePlate", towerMargin: 4 }).warnings).toEqual(["noBolts"]);
    expect(latticeTowerLayout({ towerPart: "basePlate", towerMargin: 0, towerBolt: 0 }).warnings).toEqual([]);
    expect(latticeTowerLayout({ towerBrace: 0.8 }).warnings).toEqual([]);
    expect(latticeTowerLayout({ towerBrace: 0.7 }).warnings).toEqual(["thin"]);
    expect(latticeTowerLayout({ towerLeg: 20, towerPin: 0 }).legRadius).toBeCloseTo(7.5);
    expect(latticeTowerLayout({ towerLeg: 20, towerPin: 0 }).warnings).toEqual(["narrowed"]);
    expect(latticeTowerLayout({ towerPart: "top", towerPipe: 60 }).warnings).toEqual(["narrowed"]);
    // A brace as thick as the legs is made a touch thinner without a word; a thicker one is worth telling.
    expect(latticeTowerLayout({ towerBrace: 4 })).toMatchObject({ braceRadius: 1.9, warnings: [] });
    expect(latticeTowerLayout({ towerBrace: 4.1 }).warnings).toEqual(["narrowed"]);
    // A brace's thickness is of no matter to a plate, nor a pipe's to a section.
    expect(latticeTowerLayout({ towerPart: "basePlate", towerBrace: 40 }).warnings).toEqual([]);
    expect(latticeTowerLayout({ towerPipe: 60 }).warnings).toEqual([]);
  });

  it("bring settings within their limits and take the default for what is none", () => {
    expect(latticeTowerSettings({ towerFace: 9000, towerBolt: -1, towerHeight: Number.NaN, towerPart: "roof" as never })).toMatchObject({ towerFace: 500, towerBolt: 0, towerHeight: 120, towerPart: "section" });
  });
});

describe("the lattice tower in a model scale (#3259)", () => {
  const parts = (["section", "top", "basePlate", "topPlate", "wallBracket"] as const).flatMap((towerPart) => (["triangle", "square"] as const).map((towerPlan) => ({ towerPart, towerPlan })));
  const at = (fields: LatticeTowerFields, ...scales: number[]) => scales.reduce<LatticeTowerFields>((now, scale) => ({ ...now, ...latticeTowerScalePatch(now, scale) }), fields);

  it("brings every measure of the real tower along, but not the play and the bolts", () => {
    const half = at({}, 20);
    expect(half).toMatchObject({ towerScale: 20, towerReach: 20, towerBracketHeight: 3, towerFace: 15, towerLeg: 2, towerBrace: 0.8, towerHeight: 60, towerBay: 15, towerEnd: 3, towerTaper: 12, towerPlate: 1.5, towerMargin: 4, towerPipe: 3, towerPipeWall: 0.8, towerPipeLength: 8, towerPin: 1, towerPinLength: 3 });
    for (const key of ["towerPlay", "towerBolt", "towerMinRod", "towerPart"] as const) expect(half).not.toHaveProperty(key);
    expect(latticeTowerScalePatch({ towerHeight: 90 }, 10)).toEqual({ towerScale: 10 });
  });

  it.each(parts)("comes back exactly from any other scale: $towerPart, $towerPlan", (part) => {
    for (const fields of [part, { ...part, towerFace: 47, towerLeg: 6.3, towerBrace: 2.2, towerPin: 0, towerHeight: 333 }]) {
      const back = latticeTowerSettings(at(fields, 160, 87.1, 45, 10));
      const wanted = latticeTowerSettings(fields);
      for (const key of LATTICE_TOWER_KEYS) {
        if (key === "towerMinRod") continue;
        if (isLatticeTowerChoice(key)) expect(back[key]).toBe(wanted[key]);
        else expect(back[key], key).toBeCloseTo(wanted[key], 6);
      }
      expect(latticeTowerLayout(back).height).toBeCloseTo(latticeTowerLayout(fields).height, 6);
    }
  });

  it.each([45, 87, 120, 160])("builds every part at 1:%i as one closed body, with the same legs and pins", (scale) => {
    for (const towerPlan of ["triangle", "square"] as const) {
      const legs = new Set<number>();
      const pins = new Set<number>();
      for (const towerPart of LATTICE_TOWER_PARTS) {
        const fields = at({ towerPart, towerPlan }, scale);
        const name = JSON.stringify(fields);
        const solid = solidOf(latticeTowerTriangles(fields));
        expect(solid.status(), name).toBe("NoError");
        expect(solid.decompose().length, name).toBe(1);
        const layout = latticeTowerLayout(fields);
        legs.add(layout.legRadius);
        // The wall bracket goes round the legs and has no pins.
        if (towerPart !== "wallBracket") pins.add(layout.pins?.radius ?? 0);
      }
      expect([legs.size, pins.size], `${scale} ${towerPlan}`).toEqual([1, 1]);
    }
  });

  it("keeps rods printable by the least thickness, and says so", () => {
    const n = at({}, 160);
    expect(n).toMatchObject({ towerLeg: 0.25, towerBrace: 0.1, towerMinRod: 0.8 });
    const layout = latticeTowerLayout(n);
    expect(layout.warnings).toContain("thickened");
    expect(layout.settings.towerLeg).toBe(0.25);
    expect(layout.legRadius * 2).toBeCloseTo(0.8);
    // A tower with thin rods set on purpose, or with a least thickness of its own, keeps what was chosen.
    expect(latticeTowerScalePatch({ towerBrace: 0.5 }, 20)).not.toHaveProperty("towerMinRod");
    expect(latticeTowerScalePatch({ towerMinRod: 0.4 }, 160)).not.toHaveProperty("towerMinRod");
    expect(latticeTowerLayout({}).warnings).toEqual([]);
  });

  it("does not bore the sleeve's hole down into the lattice", () => {
    for (const fields of [at({ towerPart: "top" }, 250), at({ towerPart: "top" }, 500), { ...at({ towerPart: "top" }, 160), towerTaper: 0.5 }]) {
      const { holes, pipe, settings } = latticeTowerLayout(fields);
      const lowest = holes[0].from.y;
      expect(lowest).toBeLessThan(pipe!.from);
      expect(lowest).toBeGreaterThanOrEqual(Math.min(settings.towerHeight, pipe!.from - 0.05) - 1e-9);
      const solid = solidOf(latticeTowerTriangles(fields));
      expect([solid.status(), solid.decompose().length]).toEqual(["NoError", 1]);
    }
    const usual = latticeTowerLayout({ towerPart: "top", towerPin: 0 });
    expect(usual.holes[0].from.y).toBeCloseTo(usual.pipe!.from - 1);
  });

  it("leaves a tower saved without a scale as it was", () => {
    const { towerScale: _scale, towerMinRod: _least, ...old } = latticeTowerSettings({ towerBrace: 0.5 });
    expect([...latticeTowerTriangles(old)]).toEqual([...latticeTowerTriangles({ towerBrace: 0.5 })]);
    expect(latticeTowerLayout(old).braceRadius).toBeCloseTo(0.25);
  });

  it("lets a size named together with the scale win", () => {
    expect(withLatticeTowerScale({}, { towerScale: 160, towerHeight: 95.25 })).toMatchObject({ towerScale: 160, towerHeight: 95.25, towerFace: 1.875 });
    // What is no size leaves the scaled one alone (Antigravity).
    expect(withLatticeTowerScale({}, { towerScale: 87, towerFace: null, towerLeg: "bad", towerMinRod: null, towerPlan: "round", x: 4 })).toEqual({ ...latticeTowerScalePatch({}, 87), x: 4 });
    const given = { towerHeight: 95.25 };
    expect(withLatticeTowerScale({}, given)).toBe(given);
  });
});

describe("a lattice tower that gets narrower towards the top (#3259)", () => {
  const radial = (point: { x: number; z: number }, axis: { x: number; z: number }) => Math.hypot(point.x - axis.x, point.z - axis.z);

  it("goes in evenly to the axis, from the spacing at the foot to the one at the top", () => {
    for (const towerPlan of ["triangle", "square"] as const) {
      const { rods, axis, faceTop, legs, warnings, width, depth } = latticeTowerLayout({ towerPlan, towerFaceTop: 20, towerPin: 0 });
      expect(faceTop).toBe(20);
      expect(warnings).toEqual([]);
      const standing = rods.filter((rod) => rod.level);
      expect(standing).toHaveLength(legs.length);
      for (const { from, to } of standing) {
        expect([from.y, to.y]).toEqual([0, 120]);
        expect(radial(to, axis) / radial(from, axis)).toBeCloseTo(20 / 30);
      }
      expect(Math.hypot(standing[0].to.x - standing[1].to.x, standing[0].to.z - standing[1].to.z)).toBeCloseTo(20);
      const same = latticeTowerLayout({ towerPlan, towerPin: 0 });
      expect([width, depth]).toEqual([same.width, same.depth]);
    }
  });

  it("stays the straight tower it was with 0, the foot's own spacing or a wider one, and on plates", () => {
    const plain = [...latticeTowerTriangles({})];
    for (const towerFaceTop of [0, 30, 31, 500]) expect([...latticeTowerTriangles({ towerFaceTop })]).toEqual(plain);
    const { towerFaceTop: _top, ...old } = latticeTowerSettings({});
    expect([...latticeTowerTriangles(old)]).toEqual(plain);
    for (const towerPart of ["basePlate", "topPlate"] as const) expect([...latticeTowerTriangles({ towerPart, towerFaceTop: 10 })]).toEqual([...latticeTowerTriangles({ towerPart })]);
  });

  it.each(["triangle", "square"] as const)("fits on the base plate, and the narrower parts fit on it: %s", (towerPlan) => {
    const body = (fields: LatticeTowerFields, y: number, z = 0) => solidOf(latticeTowerTriangles({ towerPlan, ...fields })).translate([0, y, z]);
    const narrowing: LatticeTowerFields = { towerFaceTop: 24 };
    expect(latticeTowerLayout({ towerPlan, ...narrowing }).pins).not.toBeNull();
    // On a triangle the axis lies before the box's middle by a part of the leg spacing.
    const aside = latticeTowerLayout({ towerPlan }).axis.z - latticeTowerLayout({ towerPlan, towerFace: 24 }).axis.z;
    expect(aside).toBeCloseTo(towerPlan === "triangle" ? 0.1443 * 6 : 0, 3);
    const pairs: [ReturnType<typeof solidOf>, (y: number, x?: number) => ReturnType<typeof solidOf>, number][] = [
      [body({ towerPart: "basePlate" }, 0), (y, x = 0) => body(narrowing, y).translate([x, 0, 0]), 3],
      ...(["section", "top", "topPlate"] as const).map((towerPart): [ReturnType<typeof solidOf>, (y: number, x?: number) => ReturnType<typeof solidOf>, number] =>
        [body(narrowing, 0), (y, x = 0) => body({ towerPart, towerFace: 24 }, y, aside).translate([x, 0, 0]), 120]),
      [body(narrowing, 0), (y, x = 0) => body({ towerFace: 24, towerFaceTop: 18 }, y, aside).translate([x, 0, 0]), 120],
    ];
    for (const [lower, upper, y] of pairs) {
      expect(lower.intersect(upper(y)).volume()).toBeLessThan(1e-3);
      expect(lower.intersect(upper(y - 0.1)).volume()).toBeGreaterThan(0.5);
      expect(lower.intersect(upper(y, 0.5)).volume()).toBeGreaterThan(0.5);
    }
  });

  it("leans no more than 30 degrees and says so", () => {
    const { faceTop, warnings, rods } = latticeTowerLayout({ towerFaceTop: 4, towerHeight: 20, towerPin: 0 });
    expect(warnings).toContain("steep");
    const { from, to } = rods.find((rod) => rod.level)!;
    expect(Math.atan2(Math.hypot(to.x - from.x, to.z - from.z), to.y - from.y)).toBeCloseTo(Math.PI / 6);
    expect(faceTop).toBeCloseTo(10);
    // Exactly as steep as allowed is no reason to warn.
    expect(latticeTowerLayout({ towerFaceTop: 10 + 1e-10, towerHeight: 20, towerPin: 0 }).warnings).not.toContain("steep");
  });

  it("leaves the pins out where the legs lean too much for their upright holes, and tells that from legs too thin", () => {
    // 0.3 mm stay round the hole: 2 - 0.3 - 1.15 = 0.55 mm for a hole 6.5 mm deep to move aside.
    const reach = (0.55 / 6.5) * 120 * Math.sqrt(3);
    expect(latticeTowerLayout({ towerFaceTop: 30 - reach + 0.01 })).toMatchObject({ warnings: [] });
    expect(latticeTowerLayout({ towerFaceTop: 30 - reach - 0.01 })).toMatchObject({ pins: null, warnings: ["noPinsLean"] });
    expect(latticeTowerLayout({ towerFaceTop: 30 - reach - 0.01, towerPinLength: 5 }).warnings).toEqual([]);
    expect(latticeTowerLayout({ towerFaceTop: 20, towerPin: 3.5 }).warnings).toEqual(["noPins"]);
  });

  it("makes legs and braces narrower where the top has no room for them", () => {
    expect(latticeTowerLayout({ towerFace: 60, towerFaceTop: 6, towerPin: 0 })).toMatchObject({ legRadius: 1.5, warnings: ["narrowed"] });
  });

  it("follows the model scale, and 0 stays 0", () => {
    expect(latticeTowerScalePatch({ towerFaceTop: 16 }, 20).towerFaceTop).toBe(8);
    expect(latticeTowerScalePatch({}, 160).towerFaceTop).toBe(0);
  });

  it.each([1, 2, 3])("stays one closed body whatever it narrows to (run %i)", (run) => {
    const next = numbers(run * 6151);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)];
    let tried = 0;
    while (tried < 50) {
      const towerFace = 5 + next() * 95;
      const fields: LatticeTowerFields = {
        towerPart: pick(["section", "top"] as const), towerPlan: pick(LATTICE_TOWER_CHOICES.towerPlan), towerBracing: pick(LATTICE_TOWER_CHOICES.towerBracing),
        towerFace, towerFaceTop: towerFace * next(), towerLeg: towerFace * (0.03 + next() * 0.3), towerBrace: towerFace * (0.02 + next() * 0.3),
        towerHeight: towerFace * (0.3 + next() * 5), towerBay: towerFace * (0.5 + next()), towerEnd: pick([0, next() * 8]), towerTaper: towerFace * (0.1 + next() * 2), towerPin: pick([0, 2]),
      };
      if (latticeTowerLayout(fields).rods.length > 60) continue;
      const name = JSON.stringify(fields);
      const solid = solidOf(latticeTowerTriangles(fields));
      expect([solid.status(), solid.decompose().length], name).toEqual(["NoError", 1]);
      const { width, depth, height } = latticeTowerNaturalSize(fields);
      const box = solid.boundingBox();
      [[-width / 2, width / 2], [0, height], [-depth / 2, depth / 2]].forEach(([low, high], axis) => {
        expect(Math.abs(box.min[axis] - low), `${name} axis ${axis}`).toBeLessThan(0.01);
        expect(Math.abs(box.max[axis] - high), `${name} axis ${axis}`).toBeLessThan(0.01);
      });
      tried += 1;
    }
  }, 60_000);
});

describe("the lattice tower as a shape", () => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "latticeTower")!;
  const tower = (fields: LatticeTowerFields = {}, place: Partial<WorkplaneShape> = {}) =>
    canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields as never), id: "tower", ...place } as WorkplaneShape);
  const other: Required<LatticeTowerFields> = {
    towerPart: "topPlate", towerPlan: "square", towerBracing: "cross", towerFace: 40, towerFaceTop: 25, towerLeg: 5, towerBrace: 2, towerHeight: 90, towerBay: 20, towerEnd: 9, towerTaper: 30,
    towerPlate: 4, towerMargin: 9, towerBolt: 4, towerPipe: 8, towerPipeWall: 2, towerPipeLength: 20, towerPin: 2.5, towerPinLength: 7, towerPlay: 0.4, towerReach: 55, towerBracketHeight: 7, towerScale: 87.1, towerMinRod: 0.6,
  };

  it("lies among the building parts at the size its settings give and has its place in the guide", () => {
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.shapes.includes("latticeTower"))?.id).toBe("architecture");
    const made = tower({ towerPart: "top" });
    expect(made).toMatchObject({ ...latticeTowerSettings({}), towerPart: "top" });
    const natural = latticeTowerNaturalSize(made);
    expect([made.width, made.depth, made.height].map((value) => value!.toFixed(4))).toEqual([natural.width, natural.depth, natural.height].map((value) => value.toFixed(4)));
    expect(guideSectionForShape(made)).toBe("latticeTower");
    const mesh = meshForShape(made)!;
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeGreaterThan(0);
  });

  it("keeps the middle of its foot in place when a setting or the part changes, also turned and lying", () => {
    for (const place of [{}, { rotation: 35, x: 12, z: -7, elevation: 40 }, { rotationX: 90, elevation: 3 }] as Partial<WorkplaneShape>[]) {
      const before = tower({}, place);
      for (const change of [{ towerHeight: 170 }, { towerPlan: "square" }, { towerFaceTop: 18 }, { towerPart: "basePlate" }, { towerPin: 0 }] as LatticeTowerFields[]) {
        const after = canonicalizeShape({ ...before, ...latticeTowerSettingsPatch(before, change) });
        const back = canonicalizeShape({ ...after, ...latticeTowerSettingsPatch(after, Object.fromEntries(Object.keys(change).map((key) => [key, before[key as keyof WorkplaneShape]]))) });
        for (const key of ["x", "z", "elevation", "width", "depth", "height"] as const) expect(back[key] ?? 0, `${JSON.stringify(place)} ${JSON.stringify(change)} ${key}`).toBeCloseTo(before[key] ?? 0, 4);
        if (!place.rotationX) expect([after.x, after.z, after.elevation ?? 0].map((value) => Math.round(value * 1e4))).toEqual([before.x, before.z, before.elevation ?? 0].map((value) => Math.round(value * 1e4)));
      }
    }
  });

  it("follows its settings over MCP unless a size is asked for", () => {
    const before = tower();
    expect(latticeTowerUpdatePatch(before, { towerHeight: 150 })).toEqual(latticeTowerSettingsPatch(before, { towerHeight: 150 }));
    expect(latticeTowerUpdatePatch(before, { towerHeight: 150, height: 40 })).toEqual({ towerHeight: 150, height: 40 });
  });

  it("takes a scale over MCP, sizes and all, also with a size asked for", () => {
    const before = tower();
    const scaled = latticeTowerUpdatePatch(before, { towerScale: 87 });
    expect(scaled).toMatchObject(latticeTowerSettingsPatch(before, latticeTowerScalePatch(before, 87)));
    expect(latticeTowerUpdatePatch(before, { towerScale: 87, height: 40 })).toMatchObject({ towerScale: 87, towerFace: 30 * 10 / 87, height: 40 });
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(tower(), tower())).toBe(true);
    for (const key of LATTICE_TOWER_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["latticeTower"]);
      expect(workplaneShapesEqual(tower(), { ...tower(), [key]: other[key] } as WorkplaneShape), key).toBe(false);
    }
    const kept = normalizeShapeCustomizations({ latticeTower: { ...other, towerFace: 9000, towerPlan: "round" } } as never).latticeTower!;
    expect(kept).toMatchObject({ towerPart: "topPlate", towerFace: 500, towerPlay: 0.4 });
    expect(kept.towerPlan).toBeUndefined();
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Mast", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([tower(other)]));
    expect(restored.shapes[0]).toMatchObject({ kind: "latticeTower", ...other });
    await expect(pack([{ ...tower(), towerHeight: -1 }]).then(importLylProject)).rejects.toThrow(/towerHeight/);
    await expect(pack([{ ...tower(), towerPart: "roof" as never }]).then(importLylProject)).rejects.toThrow(/towerPart/);
  });

  it("says in plain words when its exact body cannot be built", () => {
    for (const raw of ["The lattice tower came out as 2 solids", "The lattice tower is not a valid solid"]) expect(localizedError(raw), raw).toBe(MESSAGES_EN["error.solidNotValid"]);
  });
});
