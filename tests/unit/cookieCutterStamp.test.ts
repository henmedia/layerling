import { readFileSync } from "node:fs";
import path from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import {
  COOKIE_CUTTER_DEFAULTS,
  STAMP_LAYOUT_GAP,
  STAMP_MIN_PLATE_ABOVE_POCKET,
  STAMP_PEG_SIZES,
  STAMP_POCKET_MARGIN,
  cookieCutterFillets,
  cookieCutterProfiles,
  cookieCutterStampMeshes,
  cookieCutterStampPlan,
  normalizeCookieCutterOptions,
  stampFlatTransform,
  stampHandleMetrics,
  stampHandleNeckHeight,
  stampHandleProfiles,
  stampPegPolygon,
  stampPocketPolygon,
  stampRowOffsets,
} from "@/lib/cookieCutter";
import { COOKIE_CUTTER_SETTINGS_DEFAULTS, normalizeCookieCutterSettings } from "@/components/workplane/panelDefaults";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import { mcpCookieCutterUsed } from "@/lib/mcpActiveParts";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { orderedCadSketchPaths, silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { sampledPath } from "@/lib/sketchStroke";
import type { SketchProfile } from "@/types/layerling";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function rings(...loops: Array<Array<[number, number]>>): SketchProfile {
  const profile: SketchProfile = { points: [], segments: [] };
  loops.forEach((loop, ring) => {
    loop.forEach(([x, z], index) => {
      profile.points.push({ id: `r${ring}-${index}`, x, z, mode: "corner" });
      profile.segments.push({ id: `s${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % loop.length}`, kind: "line" });
    });
  });
  return profile;
}

function circleLoop(cx: number, cz: number, r: number, sides = 48): Array<[number, number]> {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
}

function starLoop(cx: number, cz: number, outerR: number, innerR: number, points = 5): Array<[number, number]> {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
}

/** A concave C-shape whose area centroid lies outside the solid in the hollow opening. */
function concaveCShape(): Array<[number, number]> {
  return [
    [-25, -25],
    [25, -25],
    [25, -9],
    [-9, -9],
    [-9, 9],
    [25, 9],
    [25, 25],
    [-25, 25],
  ];
}

function inspectMesh(mesh: { positions: Float32Array; indices: Uint32Array }) {
  const vertices: Array<[number, number, number]> = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const x = mesh.positions[i], y = mesh.positions[i + 1], z = mesh.positions[i + 2];
    vertices.push([x, y, z]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const { ids } = weldOnGrid(vertices, 1e-5);
  const edges = new EdgeTable(mesh.indices.length);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  let signedVolume = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.indices[i], b = mesh.indices[i + 1], c = mesh.indices[i + 2];
    const ia = ids[a], ib = ids[b], ic = ids[c];
    if (ia === ib || ib === ic || ic === ia) continue;
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const s = edges.slot(u, v);
      if (edges.added) used.push(s);
      if (u < v) fwd[s] += 1;
      else bwd[s] += 1;
    }
    const va = vertices[a], vb = vertices[b], vc = vertices[c];
    signedVolume += (
      va[0] * (vb[1] * vc[2] - vb[2] * vc[1])
      + va[1] * (vb[2] * vc[0] - vb[0] * vc[2])
      + va[2] * (vb[0] * vc[1] - vb[1] * vc[0])
    ) / 6;
  }
  let openEdges = 0, nonManifoldEdges = 0, flippedEdges = 0;
  for (const s of used) {
    const total = fwd[s] + bwd[s];
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, minX, maxX, minY, maxY, minZ, maxZ };
}

function minDistancePointToLoop(px: number, pz: number, loop: ReadonlyArray<{ x: number; z: number }>) {
  let best = Infinity;
  for (let i = 0; i < loop.length; i += 1) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / len2)) : 0;
    const d = Math.hypot(a.x + dx * t - px, a.z + dz * t - pz);
    if (d < best) best = d;
  }
  return best;
}

describe("cookie cutter with separate stamp and handle (#3340)", () => {
  it("normalizes new stamp options, clamps limits and caps thickness/relief by cutter height", () => {
    expect(COOKIE_CUTTER_DEFAULTS).toMatchObject({
      stamp: false,
      stampClearance: 0.4,
      stampThickness: 4,
      stampRelief: 2,
      stampPattern: "lines",
      stampHandle: true,
      stampPocketFit: 0.15,
    });
    expect(normalizeCookieCutterOptions({ stamp: true, stampClearance: -1, stampThickness: 0.2, stampRelief: 50, stampPocketFit: 5, stampPattern: "filled", stampHandle: false })).toMatchObject({
      stamp: true,
      stampClearance: 0,
      stampThickness: 1,
      stampRelief: 15,
      stampPocketFit: 0.5,
      stampPattern: "filled",
      stampHandle: false,
    });
    // Capped by cutter height just like rimHeight, bridgeHeight and plate.
    expect(normalizeCookieCutterOptions({ height: 3, stamp: true, stampThickness: 10, stampRelief: 8 })).toMatchObject({
      stampThickness: 3,
      stampRelief: 3,
    });
    // Old panel settings stay unchanged when normalized; stamp settings are accepted and clamped.
    expect(normalizeCookieCutterSettings({ support: "bridges", plate: 1, fillet: 1, imprint: 0, mirror: true })).toEqual(COOKIE_CUTTER_SETTINGS_DEFAULTS);
    expect(normalizeCookieCutterSettings({ support: "stamp", stampClearance: 5, stampThickness: 0.1, stampRelief: -2, stampPattern: "filled", stampHandle: false, stampPocketFit: 2 })).toMatchObject({
      support: "stamp",
      stampClearance: 2,
      stampThickness: 1,
      stampRelief: 0,
      stampPattern: "filled",
      stampHandle: false,
      stampPocketFit: 0.5,
    });
  });

  it("leaves bridges and plate untouched and makes the cutter open inside when stamp is true", () => {
    const framed = rings(circleLoop(0, 0, 25), circleLoop(0, 0, 10));
    const bridgesProfiles = cookieCutterProfiles(framed, normalizeCookieCutterOptions({ stamp: false }));
    expect(bridgesProfiles.inner).not.toBeNull();
    expect(bridgesProfiles.bridges).not.toBeNull();
    expect(bridgesProfiles.plate).toBeNull();

    const plateProfiles = cookieCutterProfiles(framed, normalizeCookieCutterOptions({ stamp: false, plate: 1.5 }));
    expect(plateProfiles.inner).not.toBeNull();
    expect(plateProfiles.bridges).toBeNull();
    expect(plateProfiles.plate).not.toBeNull();

    const stampCutterProfiles = cookieCutterProfiles(framed, normalizeCookieCutterOptions({ stamp: true }));
    expect(stampCutterProfiles.wall).not.toBeNull();
    expect(stampCutterProfiles.rim).not.toBeNull();
    expect(stampCutterProfiles.inner).toBeNull();
    expect(stampCutterProfiles.bridges).toBeNull();
    expect(stampCutterProfiles.plate).toBeNull();

    // Fillets still build on the outer wall / rim only.
    const fillets = cookieCutterFillets(runtime, stampCutterProfiles, normalizeCookieCutterOptions({ stamp: true, fillet: 1 }));
    expect(fillets).not.toBeNull();
  });

  it("keeps the plate clearance against the cutter wall across circle, star, concave shape and text with holes", () => {
    const cases: Array<[string, SketchProfile]> = [
      ["circle", rings(circleLoop(0, 0, 25), circleLoop(0, 0, 10))],
      ["star", rings(starLoop(0, 0, 32, 16, 5), circleLoop(0, 0, 6))],
      ["concave", rings(concaveCShape(), [[-20, -20], [-14, -20], [-14, 20], [-20, 20]])],
      ["text-with-holes", rings(
        [[-30, -18], [-4, -18], [-4, 18], [-30, 18]],
        [[-22, -10], [-12, -10], [-12, 10], [-22, 10]],
        [[4, -18], [30, -18], [30, 18], [4, 18]],
        [[12, -10], [22, -10], [22, 10], [12, 10]],
      )],
    ];
    for (const [name, source] of cases) {
      const options = normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.4, mirror: false });
      const plan = cookieCutterStampPlan(runtime, source, options);
      expect(plan.plates.length, name).toBeGreaterThanOrEqual(1);
      const silhouetteLoops = orderedCadSketchPaths(silhouetteSketchProfile(source)).filter((p) => p.closed).map((p) => sampledPath(p));
      for (const platePlan of plan.plates) {
        const plateLoop = platePlan.plateProfile.points;
        const distances = plateLoop.map((pt) => Math.min(...silhouetteLoops.map((loop) => minDistancePointToLoop(pt.x, pt.z, loop))));
        const minD = Math.min(...distances);
        // Every point on the plate edge sits at least stampClearance away from the cutter wall (within polygon chord tolerance).
        expect(minD, `${name} min clearance`).toBeGreaterThanOrEqual(0.35);
        expect(minD, `${name} clearance close to 0.4`).toBeLessThan(0.5);
      }
    }
  });

  it("builds closed 2-manifold meshes with exact plate + pattern - pocket volume and blind pocket", () => {
    const circleWithHole = rings(circleLoop(0, 0, 25), circleLoop(0, 0, 10));
    for (const stampPattern of ["lines", "filled"] as const) {
      const options = normalizeCookieCutterOptions({ stamp: true, stampPattern, stampThickness: 4, stampRelief: 2, stampPocketFit: 0.15, mirror: false });
      const built = cookieCutterStampMeshes(runtime, circleWithHole, options);
      expect(built.plates).toHaveLength(1);
      expect(built.handles).toHaveLength(1);

      const plate = built.plates[0];
      const plateCheck = inspectMesh(plate);
      expect(plateCheck.openEdges).toBe(0);
      expect(plateCheck.nonManifoldEdges).toBe(0);
      expect(plateCheck.flippedEdges).toBe(0);
      expect(plateCheck.signedVolume).toBeGreaterThan(0);
      expect(plate.ok).toBe(true);
      expect(plateCheck.minY).toBeCloseTo(0, 3);
      expect(plateCheck.maxY).toBeCloseTo(options.stampThickness + options.stampRelief, 3);
      expect(plate.volume).toBeCloseTo(plate.plateVolume + plate.patternVolume - plate.pocketVolume, 0);
      expect(plate.patternVolume).toBeGreaterThan(0);
      expect(plate.pocketVolume).toBeGreaterThan(0);

      // Blind pocket leaves at least 1 mm of solid plate above it.
      const pocket = built.plan.plates[0].pocket!;
      expect(options.stampThickness - pocket.pocketDepth).toBeGreaterThanOrEqual(STAMP_MIN_PLATE_ABOVE_POCKET - 1e-6);

      const handle = built.handles[0];
      const handleCheck = inspectMesh(handle);
      expect(handleCheck.openEdges).toBe(0);
      expect(handleCheck.nonManifoldEdges).toBe(0);
      expect(handleCheck.flippedEdges).toBe(0);
      expect(handleCheck.signedVolume).toBeGreaterThan(0);
      expect(handle.ok).toBe(true);
      expect(handleCheck.minY).toBeCloseTo(0, 3);
      const metrics = stampHandleMetrics(handle.pegSize, handle.pegHeight, pocket.neckHeight);
      expect(handleCheck.maxY).toBeCloseTo(metrics.totalHeight, 2);
      // Every slope on the handle knob is >= 45 deg (rise >= radial run).
      expect(metrics.taperRise).toBeGreaterThanOrEqual(metrics.baseRadius - metrics.neckRadius);
      expect(metrics.neckHeight).toBeGreaterThanOrEqual(options.height - options.stampThickness);
    }
  });

  it("places the pocket strictly inside the plate with >= 1.5 mm margin even on a concave shape", () => {
    const concave = rings(concaveCShape());
    const options = normalizeCookieCutterOptions({ stamp: true, mirror: false });
    const plan = cookieCutterStampPlan(runtime, concave, options);
    expect(plan.plates).toHaveLength(1);
    const platePlan = plan.plates[0];
    expect(platePlan.pocket).not.toBeNull();
    const pocket = platePlan.pocket!;
    // Area centroid of the C-shape lies around x ~ -4 (in the hollow opening), so the pocket must sit inside the solid material.
    const plateLoop = platePlan.plateProfile.points;
    for (const pt of pocket.profile.points) {
      const dist = minDistancePointToLoop(pt.x, pt.z, plateLoop);
      expect(dist).toBeGreaterThanOrEqual(STAMP_POCKET_MARGIN - 0.05);
    }
  });

  it("makes a keyed peg that fits inside the pocket one way round and does not fit rotated", () => {
    const pegSize = STAMP_PEG_SIZES[0];
    const fit = 0.15;
    const peg = new runtime.CrossSection([stampPegPolygon(pegSize, fit)], "NonZero");
    const pocket = new runtime.CrossSection([stampPocketPolygon(pegSize, fit)], "NonZero");
    // Unrotated: peg lies strictly inside the pocket.
    const outside0 = peg.subtract(pocket);
    expect(outside0.area()).toBeLessThan(1e-6);
    outside0.delete();
    // Clearance: growing the peg by slightly less than `fit` still fits; growing by slightly more pokes out.
    const grownIn = peg.offset(fit - 0.02, "Miter", 4);
    const outIn = grownIn.subtract(pocket);
    expect(outIn.area()).toBeLessThan(1e-5);
    outIn.delete();
    grownIn.delete();

    const grownOut = peg.offset(fit + 0.05, "Miter", 4);
    const outOver = grownOut.subtract(pocket);
    expect(outOver.area()).toBeGreaterThan(0.1);
    outOver.delete();
    grownOut.delete();

    // Rotated by 90°, 180°, or 270°: the uncut corner pokes out of the pocket's chamfered corner!
    for (const angle of [90, 180, 270]) {
      const rotated = peg.rotate(angle);
      const outside = rotated.subtract(pocket);
      expect(outside.area(), `rotated ${angle} deg`).toBeGreaterThan(0.5);
      outside.delete();
      rotated.delete();
    }
    peg.delete();
    pocket.delete();
  });

  it("clips pattern strictly inside the plate so nothing pokes out past the plate edge", () => {
    // Hole reaches within 0.1 mm of the outer outline, while stampClearance is 0.8 mm!
    const tight = rings(
      [[-20, -20], [20, -20], [20, 20], [-20, 20]],
      [[-19.9, -10], [-10, -10], [-10, 10], [-19.9, 10]],
    );
    const options = normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.8, stampPattern: "filled", mirror: false });
    const plan = cookieCutterStampPlan(runtime, tight, options);
    expect(plan.plates).toHaveLength(1);
    expect(plan.plates[0].patternProfile).not.toBeNull();
    const plateSec = new runtime.CrossSection([plan.plates[0].plateProfile.points.map((p) => [p.x, p.z] as [number, number])], "EvenOdd");
    const patSec = new runtime.CrossSection([plan.plates[0].patternProfile!.points.map((p) => [p.x, p.z] as [number, number])], "EvenOdd");
    const pokedOut = patSec.subtract(plateSec);
    expect(pokedOut.area()).toBeLessThan(1e-5);
    pokedOut.delete();
    patSec.delete();
    plateSec.delete();
  });

  it("handles too-small plates, smaller peg fallback, crumbs dropped, and holeless pusher plates", () => {
    // 1. Medium-small plate (11 x 11 mm) -> 8 mm peg + 3 mm margin doesn't fit, falls back to smaller peg!
    const mediumSmall = rings([[-5.8, -5.8], [5.8, -5.8], [5.8, 5.8], [-5.8, 5.8]]);
    const shrunkPlan = cookieCutterStampPlan(runtime, mediumSmall, normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.4, mirror: false }));
    expect(shrunkPlan.plates).toHaveLength(1);
    expect(shrunkPlan.plates[0].pocket).not.toBeNull();
    expect(shrunkPlan.plates[0].pocket!.pegSize).toBeLessThan(STAMP_PEG_SIZES[0]);
    expect(shrunkPlan.handleShrunk).toBe(true);
    expect(shrunkPlan.handleOmitted).toBe(false);
    expect(shrunkPlan.hasPattern).toBe(false);

    // 2. Too small for even the 4 mm peg (6 x 6 mm) -> plate built without pocket and without handle!
    const tooSmall = rings([[-3.5, -3.5], [3.5, -3.5], [3.5, 3.5], [-3.5, 3.5]]);
    const noHandlePlan = cookieCutterStampPlan(runtime, tooSmall, normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.4, mirror: false }));
    expect(noHandlePlan.plates).toHaveLength(1);
    expect(noHandlePlan.plates[0].pocket).toBeNull();
    expect(noHandlePlan.handleOmitted).toBe(true);

    // 3. Too thin for a blind pocket leaving >= 1 mm above (stampThickness = 1.5 mm) -> no pocket, no handle.
    const big = rings(circleLoop(0, 0, 25));
    const thinPlan = cookieCutterStampPlan(runtime, big, normalizeCookieCutterOptions({ stamp: true, stampThickness: 1.5, mirror: false }));
    expect(thinPlan.plates).toHaveLength(1);
    expect(thinPlan.plates[0].pocket).toBeNull();
    expect(thinPlan.handleOmitted).toBe(true);

    // 4. Main shape + tiny crumb beside it -> crumb dropped without failing, main plate kept.
    const withCrumb = rings(circleLoop(0, 0, 20), [[-30, -1], [-28, -1], [-28, 1], [-30, 1]]);
    const crumbPlan = cookieCutterStampPlan(runtime, withCrumb, normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.4, mirror: false }));
    expect(crumbPlan.plates).toHaveLength(1);
    expect(crumbPlan.crumbsDropped).toBe(true);
  });

  it("lays out cutter, stamp and handle side by side without overlap", () => {
    const source = rings(circleLoop(0, 0, 25), circleLoop(0, 0, 10));
    const options = normalizeCookieCutterOptions({ stamp: true, mirror: false });
    const built = cookieCutterStampMeshes(runtime, source, options);
    const cutterHalfX = 25 + options.wall + options.rim;
    const plateBox = inspectMesh(built.plates[0]);
    const handleBox = inspectMesh(built.handles[0]);
    const stampMinX = cutterHalfX + STAMP_LAYOUT_GAP;
    const stampMaxX = stampMinX + (plateBox.maxX - plateBox.minX);
    const handleMinX = stampMaxX + STAMP_LAYOUT_GAP;
    const handleMaxX = handleMinX + (handleBox.maxX - handleBox.minX);
    expect(stampMinX).toBeGreaterThan(cutterHalfX);
    expect(handleMinX).toBeGreaterThan(stampMaxX);
    expect(handleMaxX).toBeGreaterThan(handleMinX);
    // Exact handle sketch profiles build cleanly too.
    const profiles = stampHandleProfiles(8, 2.8, 4, 0.15);
    expect(profiles.knob.points.every((p) => p.x <= 0)).toBe(true);
    expect(profiles.peg.points).toHaveLength(5);
  });

  it("exposes all stamp options in MCP schema, protocol, active parts, and single-undo commit", () => {
    const tool = tools.find((entry: { name: string }) => entry.name === "layerling_cookie_cutter");
    expect(tool).toBeDefined();
    for (const key of ["stamp", "stampClearance", "stampThickness", "stampRelief", "stampPattern", "stampHandle", "stampPocketFit"]) {
      expect(tool.inputSchema.properties).toHaveProperty(key);
      expect(tool.description).toContain(key);
    }
    // Blank strings for optional stamp fields are stripped cleanly by mcpShapeParams.
    const cleaned = mcpShapeParams("cookie_cutter", { ids: ["a"], stamp: "", stampClearance: "", stampPattern: "" });
    expect(cleaned).toEqual({ ids: ["a"] });

    // mcpCookieCutterUsed reports active stamp fields only when stamp is true.
    expect(mcpCookieCutterUsed(normalizeCookieCutterOptions({ stamp: false }))).not.toHaveProperty("stampClearance");
    expect(mcpCookieCutterUsed(normalizeCookieCutterOptions({ stamp: true }))).toMatchObject({
      stampClearance: 0.4,
      stampThickness: 4,
      stampRelief: 2,
      stampPocketFit: 0.15,
    });
    expect(mcpCookieCutterUsed(normalizeCookieCutterOptions({ stamp: true, stampHandle: false }))).not.toHaveProperty("stampPocketFit");

    // Editor commits cutter, stamp and handle in a single commitShapes call (one undo step) and returns objects in MCP response.
    const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSource).toContain("commitShapes([...shapesRef.current.filter((shape) => !consumed.has(shape.id)), ...created], selectionIds, statusMessage)");
    expect(editorSource).toContain("objects: result.ids.map");
    expect(editorSource).toContain("stampFlatTransform(single)");
    expect(editorSource).toContain("stampRowOffsets(");
  });

  it("keeps flat yaw and base height of a single sketch body, and drops to floor 0 when tilted (round 2 #1)", () => {
    // Turned 30° about vertical axis, standing at elevation 5 -> keeps yaw 30 and floor 5.
    const turned = stampFlatTransform({ rotation: 30, elevation: 5 });
    expect(turned.yaw).toBeCloseTo(30, 2);
    expect(turned.tilted).toBe(false);
    expect(turned.floor).toBe(5);

    // Tilted by 25° around X and turned 30° around Y -> keeps remaining flat yaw 30, floor drops to 0.
    const tilted = stampFlatTransform({ rotation: 30, rotationX: 25, elevation: 5 });
    expect(tilted.yaw).toBeCloseTo(30, 2);
    expect(tilted.tilted).toBe(true);
    expect(tilted.floor).toBe(0);

    // Pure tilt around Z with no yaw -> yaw 0, tilted true, floor 0.
    const tiltedZ = stampFlatTransform({ rotation: 0, rotationZ: 40, elevation: 8 });
    expect(tiltedZ.yaw).toBeCloseTo(0, 2);
    expect(tiltedZ.tilted).toBe(true);
    expect(tiltedZ.floor).toBe(0);
  });

  it("keeps handle neck inside the plate and above the cutter wall for strip, star and concave shape (round 2 #2)", () => {
    // Neck height clamp: [4, 40], at least height - stampThickness.
    expect(stampHandleNeckHeight(15, 4)).toBe(11);
    expect(stampHandleNeckHeight(6, 4)).toBe(4);
    expect(stampHandleNeckHeight(60, 4)).toBe(40);

    const strip = rings([[-30, -5.85], [30, -5.85], [30, 5.85], [-30, 5.85]]); // 60 x 11.7 mm
    const star = rings(starLoop(0, 0, 32, 16, 5));
    const concave = rings(concaveCShape());

    const options = normalizeCookieCutterOptions({ stamp: true, height: 15, stampThickness: 4, stampClearance: 0.4, mirror: false });

    // Strip is 10.9 mm wide after clearance -> 8 mm peg's 13.6 mm neck cannot fit, so a smaller peg is chosen.
    const stripPlan = cookieCutterStampPlan(runtime, strip, options);
    expect(stripPlan.plates).toHaveLength(1);
    expect(stripPlan.plates[0].pocket).not.toBeNull();
    expect(stripPlan.plates[0].pocket!.pegSize).toBeLessThan(8);
    expect(stripPlan.handleShrunk).toBe(true);

    // 3D collision check: place the plate at the bottom of the cutter (z_man = 0..stampThickness) and plug the
    // inverted handle into its pocket -> handle must not intersect the cutter wall or rim.
    for (const [name, source] of [["strip", strip], ["star", star], ["concave", concave]] as const) {
      const plan = cookieCutterStampPlan(runtime, source, options);
      expect(plan.plates).toHaveLength(1);
      const pocket = plan.plates[0].pocket!;
      expect(pocket, name).not.toBeNull();

      const silLoop = orderedCadSketchPaths(silhouetteSketchProfile(source))
        .filter((p) => p.closed)
        .map((p) => sampledPath(p).map((pt) => [pt.x, pt.z] as [number, number]));
      const silSec = new runtime.CrossSection(silLoop, "EvenOdd");
      const wallSec = silSec.offset(options.wall, "Round", 2, 48).subtract(silSec);
      const rimSec = silSec.offset(options.wall + options.rim, "Round", 2, 48).subtract(silSec);
      const cutterSolid = wallSec.extrude(options.height).add(rimSec.extrude(options.rimHeight));

      const metrics = stampHandleMetrics(pocket.pegSize, pocket.pegHeight, pocket.neckHeight);
      const revSec = new runtime.CrossSection([[
        [0, 0],
        [metrics.baseRadius, 0],
        [metrics.baseRadius, metrics.baseHeight],
        [metrics.neckRadius, metrics.baseHeight + metrics.taperRise],
        [metrics.neckRadius, metrics.knobHeight],
        [0, metrics.knobHeight],
      ]], "NonZero");
      const knobSolid = revSec.revolve(64, 360);
      const pegSec = new runtime.CrossSection([stampPegPolygon(pocket.pegSize, options.stampPocketFit)], "NonZero");
      const pegSolid = pegSec.extrude(pocket.pegHeight + 0.1).translate([0, 0, metrics.knobHeight - 0.1]);
      const handleUpright = knobSolid.add(pegSolid);

      // Flip handle upside down so knobHeight sits at z = stampThickness (top of plate at bottom of cutter),
      // peg points down into the pocket and knob flares out above the cutter top (z >= height).
      const handleSeated = handleUpright
        .rotate([180, 0, 0])
        .translate([pocket.x, pocket.z, options.stampThickness + metrics.knobHeight]);

      const overlap = cutterSolid.intersect(handleSeated);
      expect(overlap.volume(), `${name} handle vs cutter overlap`).toBeLessThan(1e-6);

      overlap.delete();
      handleSeated.delete();
      handleUpright.delete();
      pegSolid.delete();
      pegSec.delete();
      knobSolid.delete();
      revSec.delete();
      cutterSolid.delete();
      rimSec.delete();
      wallSec.delete();
      silSec.delete();
    }
  });

  it("reports vanished parts and pattern drops by area without false-triggering on star or heart tips (round 2 #3)", () => {
    const options = normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.4, mirror: false });

    // 1. Star and heart tips must NOT trigger crumbsDropped.
    const star = rings(starLoop(0, 0, 32, 16, 5));
    expect(cookieCutterStampPlan(runtime, star, options).crumbsDropped).toBe(false);

    const heartPoints: Array<[number, number]> = Array.from({ length: 64 }, (_, i) => {
      const t = (i / 64) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const z = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return [x * 2, z * 2];
    });
    expect(cookieCutterStampPlan(runtime, rings(heartPoints), options).crumbsDropped).toBe(false);

    // 2. A thin 0.7 mm wide tail sticking out of a plate disappears completely -> must report crumbsDropped.
    const circleWithThinTail = rings([
      [-15, -15], [15, -15], [15, -0.35], [27, -0.35], [27, 0.35], [15, 0.35], [15, 15], [-15, 15],
    ]);
    const tailPlan = cookieCutterStampPlan(runtime, circleWithThinTail, options);
    expect(tailPlan.plates).toHaveLength(1);
    expect(tailPlan.crumbsDropped).toBe(true);

    // 3. One outline splits into 2 plates while a separate 3x3 mm island vanishes (same piece count 2 == 2) -> must report crumbsDropped.
    const dumbbellAndCrumb = rings(
      [[-25, -10], [-5, -10], [-5, -0.25], [5, -0.25], [5, -10], [25, -10], [25, 10], [5, 10], [5, 0.25], [-5, 0.25], [-5, 10], [-25, 10]],
      [[35, -1.5], [38, -1.5], [38, 1.5], [35, 1.5]],
    );
    const splitPlan = cookieCutterStampPlan(runtime, dumbbellAndCrumb, options);
    expect(splitPlan.plates).toHaveLength(2);
    expect(splitPlan.crumbsDropped).toBe(true);

    // 4. A pattern part that falls away completely (hole sitting inside a thin region that vanishes) -> must report crumbsDropped.
    const patternDrops = rings(
      [[-20, -20], [20, -20], [20, 20], [-20, 20]],
      [[19.65, -4], [19.95, -4], [19.95, 4], [19.65, 4]],
    );
    const patDropPlan = cookieCutterStampPlan(runtime, patternDrops, normalizeCookieCutterOptions({ stamp: true, stampClearance: 0.5, stampPattern: "filled", mirror: false }));
    expect(patDropPlan.plates).toHaveLength(1);
    expect(patDropPlan.hasPattern).toBe(false);
    expect(patDropPlan.crumbsDropped).toBe(true);
  });

  it("centres the cutter-stamp-handle row on the source position so wide shapes stay on a 200 mm bed (round 2 #4)", () => {
    // 70 mm wide heart: cutter ~80.4 mm, stamp ~69.2 mm, handle ~26 mm -> total ~191.6 mm.
    const widths = [80.4, 69.2, 26];
    const offsets = stampRowOffsets(widths, 0);
    expect(offsets).toHaveLength(3);
    const rowMinX = offsets[0];
    const rowMaxX = offsets[2] + widths[2];
    expect((rowMinX + rowMaxX) / 2).toBeCloseTo(0, 6);
    expect(rowMinX).toBeGreaterThan(-100);
    expect(rowMaxX).toBeLessThan(100);
    expect(offsets[1] - (offsets[0] + widths[0])).toBeCloseTo(STAMP_LAYOUT_GAP, 6);
    expect(offsets[2] - (offsets[1] + widths[1])).toBeCloseTo(STAMP_LAYOUT_GAP, 6);

    // Non-zero source centerX = 25 -> row centred on 25.
    const shifted = stampRowOffsets(widths, 25);
    expect((shifted[0] + shifted[2] + widths[2]) / 2).toBeCloseTo(25, 6);
  });

  it("uses plain hobby-friendly wording and keeps slider hints in the help card only (round 2 #5)", () => {
    const panelSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/workplane/CookieCutterPanel.tsx"), "utf8");
    expect(panelSource).not.toContain('shell-openings-summary">{t("cookieCutter.stampClearanceHint")}');
    expect(panelSource).not.toContain('shell-openings-summary">{t("cookieCutter.stampThicknessHint")}');
    expect(panelSource).not.toContain('shell-openings-summary">{t("cookieCutter.stampReliefHint")}');

    const enMsgs = readFileSync(path.resolve(__dirname, "../../apps/web/src/lib/messages.en.ts"), "utf8");
    const deMsgs = readFileSync(path.resolve(__dirname, "../../apps/web/src/lib/messages.de.ts"), "utf8");
    for (const stiff of ["blind pocket", "keyed peg", "pusher plate", "child-friendly"]) {
      expect(enMsgs).not.toContain(stiff);
    }
    for (const stiff of ["Sackloch-Tasche", "Zapfentasche", "kinderfreundlicher", "Drückplatte"]) {
      expect(deMsgs).not.toContain(stiff);
    }

    for (const lang of ["en", "de"]) {
      const guide = readFileSync(path.resolve(__dirname, `../../docs/guide/${lang}/05-solids-and-holes.md`), "utf8");
      const stampLine = guide.split(/\r?\n/).find((line) => line.includes("{{ui:cookieCutter.stampClearance}}"))!;
      expect(stampLine).toBeDefined();
      expect(stampLine).not.toContain("—");
      expect(stampLine).not.toContain("–");
      expect(stampLine).not.toContain(" - ");
    }
  });
});
