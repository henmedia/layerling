import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { libraryShapeAssets, makeShapeFromAsset, skadisTClipAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tClipBoard, tClipLength } from "@/lib/skadisGeometry";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { normalizePatties } from "@/lib/pattiesSettings";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { ARCH_PART_LIBRARY_ENTRIES } from "@/lib/archPartShape";
import type { ShapeAsset, ShapeCustomization, ShapeKind, WorkplaneShape } from "@/types/layerling";

function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function randBool(rng: () => number, p = 0.5): boolean {
  return rng() < p;
}

function randNum(rng: () => number, min: number, max: number, whole = false): number {
  const mode = rng();
  let v: number;
  if (mode < 0.15) v = min;
  else if (mode < 0.30) v = max;
  else if (mode < 0.40 && min < 0 && max > 0) v = 0;
  else v = min + rng() * (max - min);
  return whole ? Math.round(v) : Math.round(v * 100) / 100;
}

function maybe<T>(rng: () => number, fn: () => T, prob = 0.6): T | undefined {
  return rng() < prob ? fn() : undefined;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function randomColor(rng: () => number): string {
  return pick(rng, ["#e05a47", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#111827"]);
}

function randomCustomizationForKind(kind: ShapeKind, rng: () => number): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  if (randBool(rng, 0.5)) c.width = randNum(rng, 4, 150);
  if (randBool(rng, 0.5)) c.depth = randNum(rng, 4, 150);
  if (randBool(rng, 0.5)) c.height = randNum(rng, 4, 150);
  if (randBool(rng, 0.3)) c.color = randomColor(rng);

  if (kind === "sphere" || kind === "halfSphere" || kind === "paraboloid" || kind === "torus") {
    c.steps = maybe(rng, () => randNum(rng, 6, 96, true));
  }
  if (kind === "torus") {
    c.sides = maybe(rng, () => randNum(rng, 12, 96, true));
    c.torusTubeRatio = maybe(rng, () => randNum(rng, 0.05, 0.49));
    c.torusAngle = maybe(rng, () => randNum(rng, 1, 360));
    c.torusRingAngle = maybe(rng, () => randNum(rng, 1, 360));
    c.torusWall = maybe(rng, () => randNum(rng, 0, 15));
    c.torusHollow = maybe(rng, () => randBool(rng));
  }
  if (["cylinder", "ellipse", "slot", "cone", "curvedCone", "head", "tube", "ring", "counterbore", "countersink", "doubleCountersink", "finishingWasher", "teardrop", "keyhole", "hinge"].includes(kind)) {
    c.sides = maybe(rng, () => randNum(rng, 3, 96, true));
  }
  if (kind === "pyramid" || kind === "polygon" || kind === "trapezohedron") {
    c.sides = maybe(rng, () => randNum(rng, 3, 24, true));
    if (kind === "polygon") {
      c.cornerFillet = maybe(rng, () => randNum(rng, 0, 15));
      c.polygonFlat = maybe(rng, () => randBool(rng));
    }
    if (kind === "pyramid") {
      c.topWidth = maybe(rng, () => randNum(rng, 0, 40));
      c.topDepth = maybe(rng, () => randNum(rng, 0, 40));
    }
  }
  if (kind === "cone") {
    c.topRadius = maybe(rng, () => randNum(rng, 0, 40));
    c.baseRadius = maybe(rng, () => randNum(rng, 0, 40));
  }
  if (kind === "slot") c.slotEndRatio = maybe(rng, () => randNum(rng, 0.2, 1));
  if (kind === "cove") {
    c.coveRadius = maybe(rng, () => randNum(rng, 5, 50));
    c.coveLand = maybe(rng, () => randNum(rng, 0, 10));
  }
  if (kind === "roundedBox") {
    c.cornerFillet = maybe(rng, () => randNum(rng, 0, 12));
    c.topBottomFillet = maybe(rng, () => randNum(rng, 0, 8));
    c.bottomFillet = maybe(rng, () => randNum(rng, 0, 8));
    c.roundedBoxQuality = maybe(rng, () => randNum(rng, 1, 24, true));
  }
  if (kind === "gear") {
    c.teeth = maybe(rng, () => randNum(rng, 6, 48, true));
    c.gearType = maybe(rng, () => pick(rng, ["spur", "helical", "herringbone", "bevel", "internal", "rack", "worm", "wormWheel", "ratchet"]));
    c.gearProfile = maybe(rng, () => pick(rng, ["involute", "round", "simple"]));
    c.helixAngle = maybe(rng, () => randNum(rng, -45, 45));
    c.bevelHelixAngle = maybe(rng, () => randNum(rng, -45, 45));
    c.ringRackHelixAngle = maybe(rng, () => randNum(rng, -45, 45));
    c.ringRackHerringbone = maybe(rng, () => randBool(rng));
    c.boreForm = maybe(rng, () => pick(rng, ["round", "d", "doubleD", "spline"]));
  }
  if (kind === "thread") {
    c.threadRole = maybe(rng, () => pick(rng, ["rod", "screw", "nut", "bore"]));
    c.threadHead = maybe(rng, () => pick(rng, ["cylinder", "countersunk", "hex", "square", "flange", "wing", "knob", "round", "hammer"]));
    c.threadDiameter = maybe(rng, () => randNum(rng, 3, 30));
    c.threadPitch = maybe(rng, () => randNum(rng, 0.5, 4));
    c.threadTaper = maybe(rng, () => randBool(rng));
    c.threadDrive = maybe(rng, () => pick(rng, ["hex", "torx", "phillips", "slot", "robertson", "none"]));
  }
  if (kind === "gridfinity") {
    c.gridfinityType = maybe(rng, () => pick(rng, ["bin", "baseplate", "tray"]));
    if (c.gridfinityType !== "baseplate") c.gridfinityMagnets = maybe(rng, () => randBool(rng));
    c.gridfinityLip = maybe(rng, () => randBool(rng));
    c.gridfinityLabelBack = maybe(rng, () => randBool(rng));
    c.gridfinityLabelOutsideBack = maybe(rng, () => pick(rng, ["wall", "wedge"]));
    c.gridfinityLabelWedgeAngle = maybe(rng, () => pick(rng, [30, 45, 60]));
    c.gridfinityPaddingBack = maybe(rng, () => randNum(rng, 0, 41));
    c.gridfinityOverhangFront = maybe(rng, () => randNum(rng, 0, 41));
    c.gridfinityCompartmentsX = maybe(rng, () => randNum(rng, 1, 3, true));
  }
  if (kind === "skadis") {
    c.skadisClearance = maybe(rng, () => randNum(rng, 0, 1));
    c.skadisBoard = maybe(rng, () => randNum(rng, 3, 10));
    c.skadisWall = maybe(rng, () => randNum(rng, 0.8, 6));
    c.skadisOpenEdges = maybe(rng, () => pick(rng, ["left", "top,bottom"]));
    c.skadisRailSlot = maybe(rng, () => pick(rng, ["round", "octagon"]));
  }
  if (kind === "text") {
    c.text = maybe(rng, () => pick(rng, ["Hello", "Layerling"]));
    c.font = maybe(rng, () => pick(rng, ["Multilanguage", "Sans", "Serif", "Monospace"]));
    c.textCurved = maybe(rng, () => randBool(rng));
    c.textSpacing = maybe(rng, () => randNum(rng, -50, 200));
    c.textKerning = maybe(rng, () => randBool(rng));
    c.textRadius = maybe(rng, () => randNum(rng, 10, 150));
    c.textSize = maybe(rng, () => randNum(rng, 2, 40));
  }
  if (kind === "patties") {
    c.patties = normalizePatties({ outline: pick(rng, ["rectangle", "round", "hexagon"]) });
  }
  if (kind === "pipeClamp") {
    c.pipeClampDiameter = maybe(rng, () => randNum(rng, 6, 80));
    c.pipeClampParts = maybe(rng, () => pick(rng, ["onePiece", "twoHalves", "strap", "pClip"]));
    c.pipeClampScrewSize = maybe(rng, () => pick(rng, ["M3", "M4", "M5", "M6", "M8"]));
    c.pipeClampDiameter2 = maybe(rng, () => randNum(rng, 0, 40));
  }
  return c;
}

describe("audit gp15-26: shape round-trip and canonicalization invariants", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("keeps skadis tClip depth strictly idempotent across canonicalizeShape and .lyl save/open", async () => {
    const base = makeShapeFromAsset(skadisTClipAsset, { x: 0, z: 0 }, { width: 19.95, depth: 16 });
    const c1 = canonicalizeShape({ ...base });
    const c2 = canonicalizeShape({ ...c1 });
    expect(c2.depth).toBe(c1.depth);
    expect(tClipLength(true, tClipBoard(true, tClipLength(true, 6.3)))).toBe(tClipLength(true, 6.3));
    expect(tClipLength(false, tClipBoard(false, 18.6))).toBe(18.6);

    const bytes = await exportLylProject({
      projectId: "tclip-idempotent",
      projectName: "T-Clip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [c1],
      history: [editorHistoryEntry([c1], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const r1 = await importLylProject(bytes);
    const r2 = await importLylProject(bytes);
    expect(r1.shapes[0].depth).toBe(c1.depth);
    expect(r2.shapes[0].depth).toBe(r1.shapes[0].depth);
  });

  it("applies slotEndRatio, coveLand and coveRadius after mcpShapeCustomization in update_object so clamped/cleared values are not overwritten", () => {
    const editorSource = fs.readFileSync(
      path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
      "utf8",
    );
    const updateStart = editorSource.indexOf('if (command.action === "update_object")');
    expect(updateStart).toBeGreaterThan(-1);
    const updateBlock = editorSource.slice(updateStart, updateStart + 25_000);
    const customIdx = updateBlock.indexOf("const settings = mcpShapeCustomization(");
    const slotIdx = updateBlock.indexOf("mcpSlotEndRatio(");
    const coveIdx = updateBlock.indexOf("mcpCoveRadius(");
    expect(customIdx).toBeGreaterThan(-1);
    expect(slotIdx).toBeGreaterThan(customIdx);
    expect(coveIdx).toBeGreaterThan(customIdx);
  });

  it("round-trips every creatable shape asset with seeded random settings, nested objects, paint, edge history, plates and groups", async () => {
    const rng = makeRng(20261219);
    const seen = new Set<string>();
    const assets: ShapeAsset[] = [];
    for (const a of [...toolbarShapeAssets, ...libraryShapeAssets]) {
      const key = `${a.id}:${a.kind}`;
      if (!seen.has(key)) {
        seen.add(key);
        assets.push(a);
      }
    }

    const workspace = {
      ...DEFAULT_WORKPLANE_WORKSPACE,
      plates: ["Plate 1", "Plate 2"],
      platesPerRow: 2,
    };

    for (const asset of assets) {
      for (let trial = 0; trial < 3; trial++) {
        const raw = randomCustomizationForKind(asset.kind, rng);
        const custom: ShapeCustomization = normalizeShapeCustomizations({ [asset.kind]: raw })[asset.kind] ?? {};
        let shape: WorkplaneShape = {
          ...makeShapeFromAsset(asset, { x: 0, z: 0 }, custom),
          id: `s-${asset.id}-${trial}`,
          x: randNum(rng, -150, 150),
          z: randNum(rng, -150, 150),
          elevation: randNum(rng, -10, 60),
          rotation: randNum(rng, -180, 180),
          rotationX: randNum(rng, -90, 90),
          rotationZ: randNum(rng, -90, 90),
          hole: randBool(rng, 0.2),
          locked: randBool(rng, 0.15),
          hidden: randBool(rng, 0.15),
        };
        if (shape.kind === "vase" && randBool(rng, 0.6)) {
          shape.vase = { ...normalizeVaseSettings({}), mode: pick(rng, ["vase", "planter", "lamp"] as any) };
        }
        if (shape.kind === "pictureFrame" && randBool(rng, 0.6)) {
          shape.pictureFrame = normalizePictureFrameSettings({ outline: pick(rng, ["rect", "rounded", "arch", "oval"]) });
        }
        if (shape.kind === "archPart" && randBool(rng, 0.6)) {
          shape.archPartModel = pick(rng, ARCH_PART_LIBRARY_ENTRIES).id;
        }
        if (randBool(rng, 0.2)) {
          shape.paint = [{ mode: "fill", color: randomColor(rng), size: [shape.width, shape.height, shape.depth], point: [0, shape.height / 2, 0], normal: [0, 1, 0], angle: 30 }];
        }
        if (randBool(rng, 0.2)) {
          shape.lidFor = { body: "host-1", options: { style: "snap", clearance: 0.2 }, parts: ["p1"], rooms: [[0, 0]], up: [0, 1, 0] };
        }
        if (trial === 0 && shape.kind === "box") {
          const before = canonicalizeShape({ ...shape, id: `${shape.id}-before` });
          shape.edgeTreatments = [{ id: "et-1", kind: "chamfer", distance: 1, edgeIds: [1], createdAt: 1_700_000_000_000 }];
          shape.edgeTreatmentHistory = [{
            id: "eth-1",
            createdAt: 1_700_000_000_000,
            feature: { id: "et-1", kind: "chamfer", distance: 1, edgeIds: [1], createdAt: 1_700_000_000_000 },
            before,
          }];
        }
        if (trial === 2) {
          const sibling = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets[0], { x: 10, z: 5 }), id: `sib-${asset.id}` });
          shape = {
            id: `grp-${asset.id}`,
            name: `Group ${asset.id}`,
            kind: "mesh",
            color: shape.color,
            x: 0,
            z: 0,
            elevation: 0,
            size: Math.max(shape.width, shape.depth),
            width: shape.width,
            depth: shape.depth,
            height: shape.height,
            rotation: 0,
            rotationX: 0,
            rotationZ: 0,
            locked: false,
            hidden: false,
            groupedShapes: [canonicalizeShape(shape), sibling],
            groupOperation: pick(rng, ["group", "bundle", "hull"] as const),
            multicolor: true,
          };
        }

        const canonical = canonicalizeShape(shape);
        const bytes = await exportLylProject({
          projectId: `p-${asset.id}-${trial}`,
          projectName: "Roundtrip",
          createdAt: 1_700_000_000_000,
          modifiedAt: 1_700_000_000_000,
          shapes: [canonical],
          history: [editorHistoryEntry([canonical], [])],
          historyIndex: 0,
          assets: [],
          workspace,
          snapGrid: DEFAULT_SNAP_GRID,
          placementElevation: 0,
        });
        const r1 = await importLylProject(bytes);
        const r2 = await importLylProject(bytes);
        expect(stripUndefined(r1.shapes[0])).toEqual(stripUndefined(canonical));
        expect(stripUndefined(r2.shapes[0])).toEqual(stripUndefined(r1.shapes[0]));
      }
    }
  }, 30_000);
});
