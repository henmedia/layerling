import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierProfileForShape, cadProfileExpectation, textGlyphProfiles } from "@/lib/cadProfileExtrusion";
import { loadTextFonts } from "@/lib/textFonts";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { createStarGeometry } from "@/lib/starGeometry";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createGearGeometry } from "@/lib/gearGeometry";
import { createTextGeometry, curvedTextFootprint } from "@/lib/textGeometry";

/*
 * Exact profile bodies against the real kernel: each catalog shape becomes a
 * valid solid with the faces its outline predicts, agrees with its display
 * mesh, takes a fillet on a few edges - and is compared with the mesh path the
 * edge tool used before.
 */

type Vec3 = [number, number, number];

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    name: kind,
    kind,
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 10,
    rotation: 0,
    color: "#ff8800",
    ...extra,
  } as WorkplaneShape;
}

/** The display mesh in the shape's local frame, as the viewport builds it. */
function localMesh(source: WorkplaneShape) {
  const { width, depth, height } = source;
  let geometry: THREE.BufferGeometry;
  switch (source.kind) {
    case "polygon":
      geometry = createPrismGeometry(width, height, depth, source.sides ?? 6);
      break;
    case "star":
      geometry = createStarGeometry({ width, depth, height, starPoints: source.starPoints, starInnerSize: source.starInnerSize, starOuterFillet: source.starOuterFillet, starInnerFillet: source.starInnerFillet, starQuality: source.starQuality });
      break;
    case "heart":
      geometry = createHeartGeometry({ width, depth, height, heartTipFillet: source.heartTipFillet, heartQuality: source.heartQuality, heartTipFront: source.heartTipFront });
      break;
    case "crescent":
      geometry = createCrescentGeometry({ width, depth, height, crescentThickness: source.crescentThickness, crescentTipFillet: source.crescentTipFillet, crescentQuality: source.crescentQuality });
      break;
    case "slot":
      geometry = createSlotGeometry({ width, depth, height, sides: source.sides, slotEndRatio: source.slotEndRatio });
      break;
    case "honeycomb":
      geometry = createHoneycombGeometry({ width, depth, height, honeycombCellSize: source.honeycombCellSize, honeycombWallThickness: source.honeycombWallThickness, honeycombFrameWidth: source.honeycombFrameWidth });
      break;
    case "text":
      // Straight or curved, exactly as the viewport draws it.
      geometry = createTextGeometry(source);
      break;
    case "gear":
      geometry = createGearGeometry({ width, depth, height, teeth: source.teeth, toothSize: source.toothSize, toothWidth: source.toothWidth, centerHoleSize: source.centerHoleSize, gearType: source.gearType });
      break;
    default:
      throw new Error(`no mesh for ${source.kind}`);
  }
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertices: Vec3[] = [];
  for (let i = 0; i < position.count; i += 1) vertices.push([position.getX(i), position.getY(i), position.getZ(i)]);
  const faces: Vec3[] = [];
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    faces.push(index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2]);
  }
  return { vertices, faces };
}

/**
 * World mesh, written out the way LayerlingEditor's transformMesh places a
 * vertex (turn about the centre, mirror, stand on the elevation) - kept
 * independent of the Matrix4 chain the profile's transform is built with.
 */
function worldMesh(source: WorkplaneShape) {
  const mesh = localMesh(source);
  const centerY = source.height / 2;
  const rotation = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(source.rotationX ?? 0),
    THREE.MathUtils.degToRad(source.rotation ?? 0),
    THREE.MathUtils.degToRad(source.rotationZ ?? 0),
    "XYZ",
  ));
  const mx = source.mirrorX ? -1 : 1;
  const my = source.mirrorY ? -1 : 1;
  const mz = source.mirrorZ ? -1 : 1;
  const vertices = mesh.vertices.map(([x, y, z]) => {
    const v = new THREE.Vector3(x * mx, (y - centerY) * my, z * mz).applyMatrix4(rotation);
    return [v.x + source.x, v.y + (source.elevation ?? 0) + centerY, v.z + source.z] as Vec3;
  });
  const flipped = (mx * my * mz) < 0;
  return { vertices, faces: flipped ? mesh.faces.map(([a, b, c]) => [a, c, b] as Vec3) : mesh.faces };
}

describe("exact profile extrusions with the real OCCT kernel", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
    await loadTextFonts();
  });

  function profileOf(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    const mesh = worldMesh(source);
    return { profile: { ...(profile as CadModifierProfilePart), expected: cadProfileExpectation(mesh.vertices, mesh.faces) }, mesh };
  }

  function placed(profile: CadModifierProfilePart) {
    const local = profileExtrusionSolid(cad, profile);
    return profile.transform ? cad.transform(local, profile.transform) : local;
  }

  function topEdges(solid: ShapeHandle, top: number) {
    return cad.getSubShapes(solid, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return Math.abs(box.ymin - top) < 1e-6 && Math.abs(box.ymax - top) < 1e-6;
    });
  }

  function expectExactBody(source: WorkplaneShape, faces: number, volume?: number) {
    const { profile, mesh } = profileOf(source);
    const solid = placed(profile);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.subShapeCount(solid, "face")).toBe(faces);
    expect(cadProfileSolidMismatch(cad, solid, profile.expected)).toBeNull();
    const meshVolume = cadProfileExpectation(mesh.vertices, mesh.faces).volume;
    if (volume !== undefined) expect(cad.getVolume(solid)).toBeCloseTo(volume, 3);
    // Chords cut inside convex arcs and outside concave ones - never by much.
    expect(Math.abs(cad.getVolume(solid) - meshVolume) / meshVolume).toBeLessThan(0.02);
    return solid;
  }

  function expectFilletOnTop(solid: ShapeHandle, top: number, radius: number, take = 4) {
    const edges = topEdges(solid, top).slice(0, take);
    expect(edges.length).toBe(take);
    const filleted = cad.fillet(solid, edges, radius);
    expect(cad.isValid(filleted)).toBe(true);
    expect(cad.getVolume(filleted)).toBeLessThan(cad.getVolume(solid));
    return filleted;
  }

  it("builds a hexagon prism with 8 faces and the polygon's exact volume", () => {
    const source = shape("polygon", { sides: 6, width: 40, depth: 34.641, height: 12 });
    const { profile } = profileOf(source);
    const bounds = profile.expected.bounds;
    const solid = expectExactBody(source, 8);
    // Area of a regular hexagon from its corners, whatever the footprint fit did.
    const outline = profile.loops[0];
    let area = 0;
    let previous = { x: outline.x, z: outline.z };
    outline.segments.forEach((segment) => {
      area += previous.x * segment.z - segment.x * previous.z;
      previous = segment;
    });
    expect(cad.getVolume(solid)).toBeCloseTo((Math.abs(area) / 2) * 12, 3);
    expect(bounds[3] - bounds[0]).toBeCloseTo(40, 3);
    expectFilletOnTop(solid, 12, 1.5, 6);
  });

  it("builds a five-point star with rounded tips as 22 faces and fillets its top edges", () => {
    const source = shape("star", { starPoints: 5, starInnerSize: 20, starOuterFillet: 3, starInnerFillet: 2, starQuality: 16 });
    const solid = expectExactBody(source, 22);
    expectFilletOnTop(solid, 10, 1, 6);
  });

  it("builds a sharp star, a stretched star (elliptical roundings) and a 12-point star", () => {
    expectExactBody(shape("star", { starPoints: 5, starInnerSize: 18 }), 12);
    const stretched = expectExactBody(shape("star", { width: 60, depth: 30, starPoints: 6, starInnerSize: 30, starOuterFillet: 4, starInnerFillet: 3 }), 26);
    expectFilletOnTop(stretched, 10, 0.8, 5);
    expectExactBody(shape("star", { width: 50, depth: 50, starPoints: 12, starInnerSize: 38, starOuterFillet: 1, starInnerFillet: 1, starQuality: 4 }), 50);
  });

  it("builds a slot as two straight sides and two half cylinders, with the slot's exact volume", () => {
    const solid = expectExactBody(shape("slot", { width: 40, depth: 20, height: 20 }), 6, (20 * 20 + Math.PI * 10 * 10) * 20);
    expectFilletOnTop(solid, 20, 2, 4);
    expectExactBody(shape("slot", { width: 12, depth: 50, height: 5, sides: 12 }), 6, (38 * 12 + Math.PI * 6 * 6) * 5);
    expectExactBody(shape("slot", { width: 20, depth: 20, height: 5 }), 4, Math.PI * 10 * 10 * 5);
  });

  it("builds a tapered capsule (#206) as two cylinder pieces and two tangent sides, lying, standing and turned", () => {
    const solid = expectExactBody(shape("slot", { width: 60, depth: 20, height: 10, slotEndRatio: 0.5 }), 6);
    expectFilletOnTop(solid, 10, 1, 4);
    expectExactBody(shape("slot", { width: 16, depth: 70, height: 6, slotEndRatio: 0.25 }), 6);
    expectExactBody(shape("slot", { width: 50, depth: 30, height: 8, slotEndRatio: 0.3, rotation: 35, mirrorX: true }), 6);
  });

  it("builds a heart from two true lobes, with and without a rounded tip", () => {
    expectExactBody(shape("heart", { width: 40, depth: 40 }), 6);
    expectExactBody(shape("heart", { width: 40, depth: 40, heartTipFront: true }), 6);
    const rounded = expectExactBody(shape("heart", { width: 50, depth: 36, heartTipFillet: 4 }), 7);
    expectFilletOnTop(rounded, 10, 1, 3);
    const roundedFront = expectExactBody(shape("heart", { width: 50, depth: 36, heartTipFillet: 4, heartTipFront: true }), 7);
    expectFilletOnTop(roundedFront, 10, 1, 3);
  });

  it("builds a crescent from two circles with its horns rounded as on screen", () => {
    expectExactBody(shape("crescent", { crescentTipFillet: 0 }), 4);
    const rounded = expectExactBody(shape("crescent", { width: 40, depth: 40, crescentThickness: 14, crescentTipFillet: 0.5 }), 6);
    // The whole top edge, over both horns: the horn roundings are about 0.3 mm.
    expectFilletOnTop(rounded, 10, 0.2, 4);
    expectExactBody(shape("crescent", { width: 30, depth: 60, crescentThickness: 8, crescentTipFillet: 2, crescentQuality: 64 }), 6);
  });

  // 1 mm wide or narrower, the smallest thickness of 1 mm was all of the crescent's width or more: no outline.
  it("builds a crescent 1 mm wide and a narrower one", () => {
    expectExactBody(shape("crescent", { width: 1, depth: 1, size: 1, crescentThickness: 14, crescentTipFillet: 0, crescentQuality: 64 }), 4);
    expectExactBody(shape("crescent", { width: 1, depth: 1, size: 1, crescentThickness: 14, crescentTipFillet: 0.5, crescentQuality: 32 }), 6);
    expectExactBody(shape("crescent", { width: 0.8, depth: 2, size: 2, crescentTipFillet: 0, crescentQuality: 64 }), 4);
  });

  // The valleys on the line between two tips: nothing to round there, the body is the pentagon through the tips.
  it("builds a star whose valleys lie on the line between its tips, the valleys set to be rounded", () => {
    const starInnerSize = 40 * Math.cos(Math.PI / 5);
    expectExactBody(shape("star", { starPoints: 5, starInnerSize, starInnerFillet: 5 }), 12, 2.5 * 400 * Math.sin((2 * Math.PI) / 5) * 10);
    expectExactBody(shape("star", { starPoints: 5, starInnerSize, starOuterFillet: 2, starInnerFillet: 5 }), 17);
  });

  it("builds a honeycomb plate with every cell as a hole", () => {
    const source = shape("honeycomb", { width: 60, depth: 60, height: 3, honeycombCellSize: 8, honeycombWallThickness: 1.6, honeycombFrameWidth: 3 });
    const { profile } = profileOf(source);
    const holeEdges = profile.loops.slice(1).reduce((total, loop) => total + loop.segments.length, 0);
    expect(profile.loops.length).toBeGreaterThan(10);
    const solid = expectExactBody(source, 4 + 2 + holeEdges);
    expectFilletOnTop(solid, 3, 0.4, 4);
  });

  it("builds a spur gear with straight teeth and a round bore, and takes a fillet on every sharp edge", () => {
    // 12 teeth x 4 flat sides, 2 half cylinders for the bore, top and bottom.
    const gear = expectExactBody(shape("gear", { width: 40, depth: 40, height: 8 }), 52);
    expectFilletOnTop(gear, 8, 1, 6);
    // Everything but the two seams inside the bore, where its halves meet smoothly:
    // the display mesh refuses this at 1 mm (all 240 edges in the UI's "All sharp edges").
    const sharp = cad.getSubShapes(gear, "edge").filter((edge) => {
      if (cad.curveType(edge) !== "line") return true;
      const box = cad.getBoundingBox(edge);
      return Math.hypot((box.xmin + box.xmax) / 2, (box.zmin + box.zmax) / 2) > 5;
    });
    expect(sharp.length).toBe(148);
    // At 1 mm the kernel up to occt-wasm 5.8.0 gave back a compound that checked valid but held no solid;
    // since 5.8.1 it refuses that (andymai/occt-wasm#420). 0.9 mm is a real rounded gear.
    expect(() => cad.fillet(gear, sharp, 1)).toThrow(/fillet: produced an invalid solid/);
    const rounded = cad.fillet(gear, sharp, 0.9);
    expect(cad.isValid(rounded)).toBe(true);
    expect(cad.isSolid(rounded)).toBe(true);
    expectExactBody(shape("gear", { width: 60, depth: 40, teeth: 20, toothSize: 4 }), 84);
    expectExactBody(shape("gear", { width: 40, depth: 40, centerHoleSize: 0 }), 50);
    expect(cadModifierProfileForShape(shape("gear", { gearType: "helical" }))).toBeNull();
  });

  it("builds every glyph of a text as an exact body that takes a fillet on its whole top outline", () => {
    // Sans has the Hungarian accents (Multilanguage draws a "?" for them).
    const source = shape("text", { text: "Pécs", font: "Sans", width: 60, depth: 20, height: 5, x: 7, z: -4, rotation: 25 });
    const glyphs = textGlyphProfiles(source)!;
    expect(glyphs).toHaveLength(5); // P, é (body and accent), c, s
    let faces = 0;
    const box = { xmin: Infinity, zmin: Infinity, xmax: -Infinity, zmax: -Infinity };
    glyphs.forEach((glyph) => {
      const solid = placed(glyph.profile!);
      expect(cad.isValid(solid)).toBe(true);
      faces += cad.subShapeCount(solid, "face");
      const bounds = cad.getBoundingBox(solid);
      box.xmin = Math.min(box.xmin, bounds.xmin);
      box.zmin = Math.min(box.zmin, bounds.zmin);
      box.xmax = Math.max(box.xmax, bounds.xmax);
      box.zmax = Math.max(box.zmax, bounds.zmax);
      const top = topEdges(solid, 5);
      expect(top.length).toBeGreaterThan(3);
      // Around the whole top outline of every glyph. Which sizes OCCT accepts
      // on font curves varies with the glyph and even with its placement (the
      // kernel itself reports some results invalid); over 100 glyphs of five
      // faces 88 take 0.1 mm, 74 take 0.2 mm and 66 take 0.3 mm. This text at
      // this placement takes 0.2 mm on all five.
      expect(cad.isValid(cad.fillet(solid, top, 0.2))).toBe(true);
    });
    // One face per outline piece plus top and bottom: dozens, not the hundreds of the mesh.
    expect(faces).toBe(146);
    // The glyph bodies together sit where the whole display text is.
    const world = worldMesh(source);
    const display = cadProfileExpectation(world.vertices, world.faces);
    [box.xmin - display.bounds[0], box.zmin - display.bounds[2], box.xmax - display.bounds[3], box.zmax - display.bounds[5]].forEach((difference) => {
      expect(Math.abs(difference)).toBeLessThan(0.05);
    });
  });

  it("builds curved text glyph by glyph where the display bends it", () => {
    const curve = { text: "Pécs 2026", font: "Serif", textCurved: true, textRadius: 25, textSize: 8, height: 3 };
    // The last one in a box that no longer matches its letters: the display then fits it uniformly.
    [{}, { textInward: true }, { textFlipped: true }, { textInward: true, textFlipped: true, stretch: 1.2 }].forEach(({ stretch = 1, ...variant }) => {
      const base = shape("text", { ...curve, ...variant });
      const footprint = curvedTextFootprint(base);
      const source = { ...base, width: footprint.width * stretch, depth: footprint.depth * stretch, x: -6, z: 9, rotation: 40 } as WorkplaneShape;
      const glyphs = textGlyphProfiles(source)!;
      expect(glyphs).toHaveLength(9); // P, é (body and accent), c, s, 2, 0, 2, 6
      const box = { xmin: Infinity, zmin: Infinity, xmax: -Infinity, zmax: -Infinity };
      glyphs.forEach((glyph) => {
        const solid = placed(glyph.profile!);
        expect(cad.isValid(solid)).toBe(true);
        const bounds = cad.getBoundingBox(solid);
        box.xmin = Math.min(box.xmin, bounds.xmin);
        box.zmin = Math.min(box.zmin, bounds.zmin);
        box.xmax = Math.max(box.xmax, bounds.xmax);
        box.zmax = Math.max(box.zmax, bounds.zmax);
        // Serif at 8 mm has hairline strokes and a small accent: 0.05 mm goes
        // round every glyph's whole top outline in all three placements (the
        // accent refuses 0.1 mm, most glyphs 0.3 mm).
        expect(cad.isValid(cad.fillet(solid, topEdges(solid, 3), 0.05))).toBe(true);
      });
      const world = worldMesh(source);
      expect(glyphs.reduce((total, glyph) => total + glyph.triangleCount, 0)).toBe(world.faces.length);
      const display = cadProfileExpectation(world.vertices, world.faces);
      [box.xmin - display.bounds[0], box.zmin - display.bounds[2], box.xmax - display.bounds[3], box.zmax - display.bounds[5]].forEach((difference) => {
        expect(Math.abs(difference)).toBeLessThan(0.05);
      });
    });
  });

  it("puts a turned, mirrored and lifted star exactly where the display mesh is", () => {
    const source = shape("star", {
      x: 12.5, z: -7, elevation: 4, rotation: 33, rotationX: 90, rotationZ: 15,
      mirrorX: true, width: 44, depth: 30, starPoints: 7, starInnerSize: 22, starOuterFillet: 2, starInnerFillet: 1,
    });
    const { profile } = profileOf(source);
    const solid = placed(profile);
    expect(cad.isValid(solid)).toBe(true);
    const box = cad.getBoundingBox(solid);
    const expected = profile.expected.bounds;
    // Fillets are sampled in the mesh, so allow the chord height, nothing more.
    [box.xmin, box.ymin, box.zmin, box.xmax, box.ymax, box.zmax].forEach((value, index) => {
      expect(Math.abs(value - expected[index])).toBeLessThan(0.05);
    });
  });

  it("refuses a body that does not match its mesh, so the worker can fall back", () => {
    const source = shape("heart", { width: 40, depth: 40 });
    const { profile } = profileOf(source);
    const solid = placed(profile);
    const moved = { bounds: profile.expected.bounds.map((value, index) => (index === 0 || index === 3 ? value + 10 : value)), volume: profile.expected.volume };
    expect(cadProfileSolidMismatch(cad, solid, moved)).toMatch(/bounds/);
    const hollow = { bounds: profile.expected.bounds, volume: profile.expected.volume * 0.5 };
    expect(cadProfileSolidMismatch(cad, solid, hollow)).toMatch(/volume/);
  });

  it("is much faster than rebuilding the same star from its display mesh", () => {
    const source = shape("star", { starPoints: 5, starInnerSize: 20, starOuterFillet: 3, starInnerFillet: 2, starQuality: 16 });
    const mesh = worldMesh(source);

    const exactStart = performance.now();
    const exact = placed(profileOf(source).profile);
    const exactFillet = cad.fillet(exact, topEdges(exact, 10).slice(0, 6), 1);
    const exactMs = performance.now() - exactStart;
    expect(cad.isValid(exactFillet)).toBe(true);

    // The mesh path of cadModifier.worker.ts reconstructSolid: STL import,
    // heal, merge coplanar faces.
    const meshStart = performance.now();
    const lines = ["solid layerling"];
    mesh.faces.forEach(([a, b, c]) => {
      lines.push(`facet normal 0 0 0\n outer loop\n  vertex ${mesh.vertices[a].join(" ")}\n  vertex ${mesh.vertices[b].join(" ")}\n  vertex ${mesh.vertices[c].join(" ")}\n endloop\nendfacet`);
    });
    lines.push("endsolid layerling");
    const imported = cad.importStl(lines.join("\n"));
    let fromMesh = cad.fixShape(imported);
    if (!cad.isSolid(fromMesh)) {
      // The worker's second route: sew the faces into a closed shell.
      fromMesh = cad.sewAndSolidify(cad.getSubShapes(imported, "face"), 1e-5);
      fromMesh = cad.fixShape(fromMesh);
    }
    if (cad.isSolid(fromMesh)) fromMesh = cad.healSolid(fromMesh, 1e-4);
    fromMesh = cad.fixFaceOrientations(fromMesh);
    fromMesh = cad.removeDegenerateEdges(fromMesh);
    fromMesh = cad.unifySameDomain(fromMesh);
    expect(cad.isValid(fromMesh)).toBe(true);
    const meshFaces = cad.subShapeCount(fromMesh, "face");
    const meshTopEdges = topEdges(fromMesh, 10);
    let meshFilletOk = true;
    try {
      cad.fillet(fromMesh, meshTopEdges.slice(0, 6), 1);
    } catch {
      meshFilletOk = false;
    }
    const meshMs = performance.now() - meshStart;

    console.info(`[exact profile] star: exact 22 faces, build + fillet ${exactMs.toFixed(0)} ms; mesh ${mesh.faces.length} triangles -> ${meshFaces} faces, build + fillet ${meshMs.toFixed(0)} ms (fillet ${meshFilletOk ? "ok" : "refused"})`);
    expect(meshFaces).toBeGreaterThan(22);
    expect(exactMs).toBeLessThan(meshMs);
  });
});
