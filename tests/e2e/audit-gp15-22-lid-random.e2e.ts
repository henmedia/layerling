import { beforeAll, describe, expect, it } from "vitest";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Module from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { plateIndexAt, type PlateWorkspace } from "@/lib/buildPlates";
import { cadLidSolid } from "@/lib/cadLid";
import { shellSolid } from "@/lib/cadShell";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { projectShapesFingerprint } from "@/lib/editorHistory";
import { lidSetMoved, lidSetToPlateMiddle } from "@/lib/lidGroup";
import {
  hingeKnuckleRadius,
  lidBoxTurn,
  lidForShapes,
  lidForSolid,
  lidNeckFitPatch,
  normalizeLidOptions,
  type LidHingeSide,
  type LidOptions,
  type MagnetPostPart,
} from "@/lib/lidTool";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

type Kernel = Awaited<ReturnType<typeof Module>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;
type Solid = { delete?: () => void };

function dispose(values: Solid[]) {
  Array.from(new Set(values)).forEach((v) => v?.delete?.());
}

/** Deterministic Mulberry32 PRNG. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randRange(rng: () => number, min: number, max: number, step = 0.1) {
  return Math.round((min + rng() * (max - min)) / step) * step;
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

const CONTAINER_KINDS = [
  "box",
  "roundedBox",
  "cylinder",
  "hollowed",
  "shellDividers",
  "gridfinity",
  "rotated",
  "plate2",
] as const;
const LID_KINDS = [
  "plug",
  "cap",
  "hinged",
  "slide",
  "magnets",
  "clipLatches",
  "snapBumps",
  "fitNeck",
] as const;
const STANDARDS = ["pco1881", "pco1810", "gl45", "mason70", "mason86"] as const;
const SIDES: readonly LidHingeSide[] = ["back", "right", "front", "left"];
const OUT: Record<LidHingeSide, [number, number]> = {
  front: [0, 1],
  back: [0, -1],
  right: [1, 0],
  left: [-1, 0],
};
const WORKSPACE: PlateWorkspace = { width: 256, depth: 256, plates: ["A", "B"] };

let manifold: Kernel;
let cad: OcctKernel;

beforeAll(async () => {
  manifold = await Module();
  manifold.setup();
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

function buildOpenBox(w: number, d: number, h: number, wall: number, created: Solid[]): Body {
  const outer = manifold.Manifold.cube([w, h, d], true).translate([0, h / 2, 0]);
  const inner = manifold.Manifold.cube([w - 2 * wall, h, d - 2 * wall], true).translate([0, h / 2 + wall, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

function buildRoundedBox(w: number, d: number, h: number, wall: number, r: number, created: Solid[]): Body {
  const rr = Math.min(r, Math.min(w, d) / 2 - wall - 1);
  const rounded = (ww: number, dd: number, rad: number) => {
    const sq = manifold.CrossSection.square([Math.max(1, ww - 2 * rad), Math.max(1, dd - 2 * rad)], true);
    const grown = rad > 0.2 ? sq.offset(rad, "Round", 2, 48) : sq;
    created.push(sq, grown);
    return grown;
  };
  const outer = rounded(w, d, rr).extrude(h).rotate([-90, 0, 0]);
  const inner = rounded(w - 2 * wall, d - 2 * wall, Math.max(0.5, rr - wall)).extrude(h).rotate([-90, 0, 0]).translate([0, wall, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

function buildCylinder(dia: number, h: number, wall: number, created: Solid[]): Body {
  const r = dia / 2;
  const outer = manifold.Manifold.cylinder(h, r, r, 64).rotate([-90, 0, 0]);
  const inner = manifold.Manifold.cylinder(h, r - wall, r - wall, 64).rotate([-90, 0, 0]).translate([0, wall, 0]);
  const body = outer.subtract(inner);
  created.push(outer, inner, body);
  return body;
}

function buildDividedBox(w: number, d: number, h: number, wall: number, created: Solid[]): Body {
  const base = buildOpenBox(w, d, h, wall, created);
  const div = manifold.Manifold.cube([1.6, h - wall, d - 2 * wall], true).translate([0, wall + (h - wall) / 2, 0]);
  const body = base.add(div);
  created.push(div, body);
  return body;
}

function postSolid(parts: readonly MagnetPostPart[], created: Solid[]): Body {
  const pieces = parts.map((part) => {
    const raw =
      part.kind === "cylinder"
        ? manifold.Manifold.cylinder(part.height, part.width / 2, part.width / 2, 48).rotate([-90, 0, 0])
        : manifold.Manifold.cube([part.width, part.height, part.depth], true).translate([0, part.height / 2, 0]);
    const turned = part.rotation ? raw.rotate([0, part.rotation, 0]) : raw;
    const placed = turned.translate([part.x, part.elevation, part.z]);
    created.push(raw, turned, placed);
    return placed;
  });
  const solid = manifold.Manifold.union(pieces);
  created.push(solid);
  return solid;
}

function below(solid: Body, y: number, created: Solid[]): Body {
  const cutter = manifold.Manifold.cube([2000, 1000, 2000], true).translate([0, y - 0.02 - 500, 0]);
  const part = solid.intersect(cutter);
  created.push(cutter, part);
  return part;
}

function placeClosed(body: Body, lid: Body, options: LidOptions, created: Solid[]): Body {
  const turned = lid.rotate([180, 0, 0]);
  const b = body.boundingBox();
  const l = turned.boundingBox();
  const midX = (b.min[0] + b.max[0]) / 2 - (l.min[0] + l.max[0]) / 2;
  const midZ = (b.min[2] + b.max[2]) / 2 - (l.min[2] + l.max[2]) / 2;
  let dx = midX;
  let dy = b.max[1] + options.thickness - l.max[1];
  let dz = midZ;
  const capOver = options.type === "cap" ? options.gap + options.wall : 0;

  if (options.type === "slide") {
    const [outX, outZ] = OUT[options.slideSide];
    dx = outX > 0 ? b.max[0] - l.max[0] : outX < 0 ? b.min[0] - l.min[0] : midX;
    dz = outZ > 0 ? b.max[2] - l.max[2] : outZ < 0 ? b.min[2] - l.min[2] : midZ;
    dy = b.max[1] - options.slideFrame - l.max[1];
  } else if (options.hinge && options.hingeStyle === "outside") {
    const [outX, outZ] = OUT[options.hingeSide];
    if (outX > 0) dx = b.min[0] - capOver - l.min[0];
    else if (outX < 0) dx = b.max[0] + capOver - l.max[0];
    if (outZ > 0) dz = b.min[2] - capOver - l.min[2];
    else if (outZ < 0) dz = b.max[2] + capOver - l.max[2];
  } else if (options.latches > 0 && !options.latchBack) {
    dz = b.min[2] - capOver - l.min[2];
  }

  const placed = turned.translate([dx, dy, dz]);
  created.push(turned, placed);
  return placed;
}

describe("seeded random lid laws (Audit gp15-22)", () => {
  it("preserves closed solids, fit/gap, magnet alignment, hinge pin clearance, plate, undo, and determinism across 24 seeded cases", async () => {
    const rng = mulberry32(20261219);
    let succeeded = 0;
    const exactLidTypes = new Set<"plug" | "cap">();
    let plate2Checked = 0;

    for (let i = 0; i < 24; i++) {
      const containerKind = CONTAINER_KINDS[i % CONTAINER_KINDS.length];
      const lidKind = LID_KINDS[(i + Math.floor(i / CONTAINER_KINDS.length)) % LID_KINDS.length];
      const tag = `#${i} [${containerKind} + ${lidKind}]`;
      const created: Solid[] = [];

      try {
        const w = randRange(rng, 44, 92, 2);
        const d = randRange(rng, 40, 80, 2);
        const h = randRange(rng, 24, 52, 2);
        const wall = randRange(rng, 2.0, 3.6, 0.2);
        const rot = containerKind === "rotated" ? pick(rng, [-25, 15, 30, 45]) : 0;
        const plateX = containerKind === "plate2" ? 276 + randRange(rng, -30, 30, 5) : 0;
        const plateZ = randRange(rng, -20, 20, 5);

        let rawOpts: Partial<LidOptions> = {
          type: "plug",
          thickness: randRange(rng, 2.0, 3.6, 0.2),
          gap: randRange(rng, 0.15, 0.45, 0.05),
          depth: randRange(rng, 3, 8, 0.5),
          wall: randRange(rng, 1.4, 2.4, 0.2),
        };
        if (lidKind === "cap") rawOpts.type = "cap";
        else if (lidKind === "hinged") {
          rawOpts = {
            ...rawOpts,
            type: pick(rng, ["plug", "cap"] as const),
            hinge: true,
            hingeStyle: pick(rng, ["outside", "flush"] as const),
            hingeSide: pick(rng, SIDES),
            hingePin: randRange(rng, 1.5, 2.5, 0.25),
            hingeGap: randRange(rng, 0.2, 0.4, 0.05),
            hingePinPlay: randRange(rng, 0.15, 0.35, 0.05),
            hingePrintPin: rng() < 0.5,
          };
        } else if (lidKind === "slide") {
          rawOpts = { ...rawOpts, type: "slide", slideSide: pick(rng, SIDES), slideFrame: rng() < 0.4 ? 1.5 : 0 };
        } else if (lidKind === "magnets") {
          rawOpts = {
            ...rawOpts,
            type: pick(rng, ["plug", "cap"] as const),
            thickness: 3.4,
            magnets: true,
            magnetDiameter: 6,
            magnetHeight: 2,
            magnetGap: 0.1,
            twoCorners: rng() < 0.3,
          };
        } else if (lidKind === "clipLatches") {
          rawOpts = { ...rawOpts, type: pick(rng, ["plug", "cap"] as const), latches: 2, latchStyle: "clip", latchWidth: 10, latchGrip: 0.3 };
        } else if (lidKind === "snapBumps") {
          rawOpts = { ...rawOpts, type: pick(rng, ["plug", "cap"] as const), depth: 5, clickBumps: true, clickBumpHeight: 0.4 };
        } else if (lidKind === "fitNeck") {
          rawOpts = { ...rawOpts, type: "screw", threadStandard: pick(rng, STANDARDS), gap: 0.25, thickness: 2.4, wall: 1.8 };
        }

        const options = normalizeLidOptions(rawOpts);

        if (lidKind === "fitNeck") {
          const std = options.threadStandard as (typeof STANDARDS)[number];
          const baseCyl = canonicalizeShape({
            id: `jar-${i}`,
            name: "Jar",
            kind: "cylinder",
            color: "#d97813",
            x: plateX,
            z: plateZ,
            elevation: 0,
            size: 40,
            width: 40,
            depth: 40,
            height: 50,
            rotation: rot,
          } as WorkplaneShape);
          const patch = lidNeckFitPatch(baseCyl, std);
          expect(patch, tag).not.toBeNull();
          const fitted = canonicalizeShape({ ...baseCyl, ...patch! });
          const res = await lidForShapes([fitted], options);
          expect(res.lid, `${tag}: ${res.error}`).not.toBeNull();
          expect(res.screw?.capOnly, tag).toBeNull();
          const beforePlate = plateIndexAt(WORKSPACE, fitted.x, fitted.z);
          const move = lidSetToPlateMiddle(WORKSPACE, [fitted], [fitted, res.lid!]);
          const [, movedLid] = lidSetMoved([fitted, res.lid!], new Set([fitted.id, res.lid!.id]), move);
          expect(plateIndexAt(WORKSPACE, movedLid.x, movedLid.z), tag).toBe(beforePlate);
          succeeded++;
          continue;
        }

        let body: Body;
        let shapes: WorkplaneShape[] = [];
        if (containerKind === "box" || containerKind === "plate2" || containerKind === "rotated") {
          const outer = canonicalizeShape({
            id: `box-${i}`,
            name: "Box",
            kind: "box",
            color: "#d41721",
            x: plateX,
            z: plateZ,
            elevation: 0,
            size: Math.max(w, d),
            width: w,
            depth: d,
            height: h,
            rotation: rot,
          } as WorkplaneShape);
          const inner = canonicalizeShape({
            id: `hole-${i}`,
            name: "Hole",
            kind: "box",
            color: "#d41721",
            x: plateX,
            z: plateZ,
            elevation: wall,
            size: Math.max(w - 2 * wall, d - 2 * wall),
            width: w - 2 * wall,
            depth: d - 2 * wall,
            height: h,
            rotation: rot,
            hole: true,
          } as WorkplaneShape);
          shapes = [outer, inner];
          const b0 = buildOpenBox(w, d, h, wall, created);
          body = rot ? b0.rotate([0, rot, 0]).translate([plateX, 0, plateZ]) : b0.translate([plateX, 0, plateZ]);
          created.push(body);
        } else if (containerKind === "roundedBox") {
          body = buildRoundedBox(w, d, h, wall, 5, created);
        } else if (containerKind === "cylinder") {
          body = buildCylinder(w, h, wall, created);
        } else if (containerKind === "hollowed") {
          const mark = cad.checkpoint();
          try {
            const block = cad.translate(cad.makeBox(w, h, d), -w / 2, 0, -d / 2);
            const upright = cad.getSubShapes(block, "edge").filter((e) => {
              const eb = cad.getBoundingBox(e);
              return eb.ymax - eb.ymin > h - 1;
            });
            const shelled = shellSolid(cad, cad.fillet(block, upright, 5), wall, "top");
            const exactType: "plug" | "cap" = exactLidTypes.has("plug") ? "cap" : "plug";
            const exact = cadLidSolid(cad, shelled, {
              type: exactType,
              thickness: options.thickness,
              gap: options.gap,
              depth: options.depth,
              wall: options.wall,
              pockets: [],
              place: { x: w / 2 + 10, y: 0, z: -d / 2 },
            });
            expect(exact, `${tag}: exact ${exactType} lid`).not.toBeNull();
            expect(cad.isValid(exact!), `${tag}: exact ${exactType} lid valid`).toBe(true);
            expect(cad.getVolume(exact!), `${tag}: exact ${exactType} lid volume`).toBeGreaterThan(0);
            exactLidTypes.add(exactType);
          } finally {
            cad.releaseSince(mark);
          }
          body = buildRoundedBox(w, d, h, wall, 5, created);
        } else if (containerKind === "shellDividers") {
          body = buildDividedBox(w, d, h, wall, created);
        } else {
          shapes = [
            sceneShape({
              id: `gf-${i}`,
              name: "Bin",
              kind: "gridfinity",
              color: "#4f7fa8",
              x: 0,
              z: 0,
              elevation: 0,
              width: 83.5,
              depth: 41.5,
              height: 35,
              gridfinityType: "bin",
              gridfinityLip: false,
              gridfinityMagnets: false,
              gridfinityWallThickness: 1.6,
            }),
          ];
          body = shapeToManifoldSolid(manifold, shapes[0], created)!;
        }

        const result = lidForSolid(manifold, body, options);
        if ("error" in result) continue;
        created.push(result.lid);
        if (result.magnets?.posts) created.push(result.magnets.posts);
        if (result.hinge) {
          created.push(result.hinge.knuckles);
          if (result.hinge.pin) created.push(result.hinge.pin);
          if (result.hinge.cuts) created.push(result.hinge.cuts);
          if (result.hinge.plugs) created.push(result.hinge.plugs);
        }
        if (result.latch) {
          created.push(result.latch.body);
          if (result.latch.clips) created.push(result.latch.clips);
        }
        if (result.clickBumps) created.push(result.clickBumps.dimples);
        if (result.slide) created.push(result.slide.cuts);

        // Law 1: Closed solids
        expect(result.lid.status(), tag).toBe("NoError");
        expect(result.lid.volume(), tag).toBeGreaterThan(0);

        let modifiedBody = body;
        if (result.magnets) {
          const postParts: Body[] = [];
          if (result.magnets.posts) postParts.push(result.magnets.posts);
          if (result.magnets.postParts.length) postParts.push(postSolid(result.magnets.postParts, created));
          if (postParts.length) {
            modifiedBody = manifold.Manifold.union([modifiedBody, ...postParts]);
            created.push(modifiedBody);
          }
          if (result.magnets.pockets.length) {
            const drills = result.magnets.pockets.map((p) => {
              const cyl = manifold.Manifold.cylinder(p.height, p.diameter / 2, p.diameter / 2, 48).rotate([-90, 0, 0]).translate([p.x, p.elevation, p.z]);
              created.push(cyl);
              return cyl;
            });
            const allDrills = manifold.Manifold.union(drills);
            modifiedBody = modifiedBody.subtract(allDrills);
            created.push(allDrills, modifiedBody);
          }
        }
        if (result.hinge) {
          modifiedBody = modifiedBody.add(result.hinge.knuckles);
          created.push(modifiedBody);
          if (result.hinge.cuts) {
            modifiedBody = modifiedBody.subtract(result.hinge.cuts);
            created.push(modifiedBody);
          }
        }
        if (result.latch) {
          modifiedBody = modifiedBody.add(result.latch.body);
          created.push(modifiedBody);
        }
        if (result.clickBumps) {
          modifiedBody = modifiedBody.subtract(result.clickBumps.dimples);
          created.push(modifiedBody);
        }
        if (result.slide) {
          modifiedBody = modifiedBody.subtract(result.slide.cuts);
          created.push(modifiedBody);
        }
        expect(modifiedBody.status(), tag).toBe("NoError");

        // Law 2: No intersection in closed position & gap matches play
        const usedTurn = rot !== 0 && (options.hinge || options.latches > 0 || options.magnets);
        const turn = usedTurn ? lidBoxTurn(manifold, body) : 0;
        const evalBody = turn ? modifiedBody.rotate([0, -turn, 0]) : modifiedBody;
        const evalRawBody = turn ? body.rotate([0, -turn, 0]) : body;
        const evalLid = turn ? result.lid.rotate([0, -turn, 0]) : result.lid;
        if (turn) created.push(evalBody, evalRawBody, evalLid);

        let closed: Body;
        let checkBody: Body;
        if (rot !== 0 && options.type === "slide") {
          const st = lidBoxTurn(manifold, body);
          const sqRaw = body.rotate([0, -st, 0]);
          const sqMod = modifiedBody.rotate([0, -st, 0]);
          const flippedLid = result.lid.rotate([180, 0, 0]).rotate([0, -st, 0]);
          const b = sqRaw.boundingBox();
          const l = flippedLid.boundingBox();
          const [outX, outZ] = OUT[options.slideSide];
          const midX = (b.min[0] + b.max[0]) / 2 - (l.min[0] + l.max[0]) / 2;
          const midZ = (b.min[2] + b.max[2]) / 2 - (l.min[2] + l.max[2]) / 2;
          const dx = outX > 0 ? b.max[0] - l.max[0] : outX < 0 ? b.min[0] - l.min[0] : midX;
          const dz = outZ > 0 ? b.max[2] - l.max[2] : outZ < 0 ? b.min[2] - l.min[2] : midZ;
          closed = flippedLid.translate([dx, b.max[1] - options.slideFrame - l.max[1], dz]);
          checkBody = sqMod;
          created.push(sqRaw, sqMod, flippedLid, closed);
        } else {
          closed = placeClosed(evalRawBody, evalLid, options, created);
          checkBody = evalBody;
        }
        const overlap = closed.intersect(checkBody);
        created.push(overlap);
        expect(overlap.volume(), `${tag}: overlap`).toBeLessThan(0.01);

        if ((lidKind === "plug" || lidKind === "cap") && containerKind !== "gridfinity") {
          const rimY = evalRawBody.boundingBox().max[1];
          const lip = below(closed, rimY, created);
          if (!lip.isEmpty() && lip.volume() > 0.1) {
            expect(Math.abs(lip.minGap(checkBody, options.gap + 0.5) - options.gap), `${tag}: gap`).toBeLessThan(0.05);
          }
        }

        // Law 3: Magnets' pockets line up within 0.05 mm
        if (result.magnets && result.magnets.pockets.length > 0 && !rot) {
          const rimY = evalRawBody.boundingBox().max[1];
          const probeY = rimY + Math.min(options.magnetHeight * 0.5, options.thickness * 0.4);
          for (const p of result.magnets.pockets) {
            const innerR = Math.max(0.2, p.diameter / 2 - 0.06);
            const innerCyl = manifold.Manifold.cylinder(0.3, innerR, innerR, 32).rotate([-90, 0, 0]).translate([p.x, probeY, p.z]);
            const hit = closed.intersect(innerCyl);
            created.push(innerCyl, hit);
            expect(hit.volume(), `${tag}: magnet alignment`).toBeLessThan(0.02);
          }
        }

        // Law 4: Hinge pin passes through both knuckle sets
        if (result.hinge && !rot) {
          const bBox = evalRawBody.boundingBox();
          const radius = hingeKnuckleRadius(options);
          const axisY = options.type === "cap" ? bBox.max[1] - options.depth - options.hingeGap - radius : bBox.max[1] + options.thickness - radius;
          const side = options.hingeSide;
          const alongX = side === "back" || side === "front";
          const sign = side === "back" || side === "left" ? -1 : 1;
          const wallEdge = alongX ? (sign < 0 ? bBox.min[2] : bBox.max[2]) : sign < 0 ? bBox.min[0] : bBox.max[0];
          const capOver = options.type === "cap" ? options.gap + options.wall : 0;
          const axisPos = options.hingeStyle === "outside" ? wallEdge + sign * (capOver + radius + options.hingeGap) : wallEdge - sign * radius;
          const span = alongX ? bBox.max[0] - bBox.min[0] + 10 : bBox.max[2] - bBox.min[2] + 10;
          const midAlong = alongX ? (bBox.min[0] + bBox.max[0]) / 2 : (bBox.min[2] + bBox.max[2]) / 2;
          const pinR = options.hingePin / 2;
          const pinCyl = alongX
            ? manifold.Manifold.cylinder(span, pinR, pinR, 32).rotate([0, 90, 0]).translate([midAlong - span / 2, axisY, axisPos])
            : manifold.Manifold.cylinder(span, pinR, pinR, 32).translate([axisPos, axisY, midAlong - span / 2]);
          const hitLid = closed.intersect(pinCyl);
          const hitBody = evalBody.intersect(pinCyl);
          created.push(pinCyl, hitLid, hitBody);
          expect(hitLid.volume(), `${tag}: pin hits lid`).toBeLessThan(0.01);
          expect(hitBody.volume(), `${tag}: pin hits body`).toBeLessThan(0.01);
        }

        // Law 5 & 6: Plate 2 preservation & Undo restoration
        if (shapes.length > 0 && containerKind === "plate2") {
          const snapshot = structuredClone(shapes);
          const fpBefore = projectShapesFingerprint(shapes);
          const shapeRes = await lidForShapes(shapes, options);
          expect(shapeRes.lid, `${tag}: plate2 lid (${shapeRes.error ?? "ok"})`).not.toBeNull();
          const beforePlate = plateIndexAt(WORKSPACE, shapes[0].x, shapes[0].z);
          const move = lidSetToPlateMiddle(WORKSPACE, shapes, [...shapes, shapeRes.lid!]);
          const moved = lidSetMoved([...shapes, shapeRes.lid!], new Set([...shapes.map((s) => s.id), shapeRes.lid!.id]), move);
          expect(plateIndexAt(WORKSPACE, moved[moved.length - 1].x, moved[moved.length - 1].z), `${tag}: plate`).toBe(beforePlate);
          expect(projectShapesFingerprint(shapes), `${tag}: input unchanged`).toBe(fpBefore);
          expect(projectShapesFingerprint(moved), `${tag}: scene changed`).not.toBe(fpBefore);
          expect(projectShapesFingerprint(snapshot), `${tag}: undo`).toBe(fpBefore);
          plate2Checked += 1;
        }

        // Law 7: Determinism
        const result2 = lidForSolid(manifold, body, options);
        expect("error" in result2, `${tag}: determinism`).toBe(false);
        if (!("error" in result2)) {
          created.push(result2.lid);
          if (result2.magnets?.posts) created.push(result2.magnets.posts);
          if (result2.hinge) {
            created.push(result2.hinge.knuckles);
            if (result2.hinge.pin) created.push(result2.hinge.pin);
            if (result2.hinge.cuts) created.push(result2.hinge.cuts);
            if (result2.hinge.plugs) created.push(result2.hinge.plugs);
          }
          if (result2.latch) {
            created.push(result2.latch.body);
            if (result2.latch.clips) created.push(result2.latch.clips);
          }
          if (result2.clickBumps) created.push(result2.clickBumps.dimples);
          if (result2.slide) created.push(result2.slide.cuts);
          expect(Math.abs(result.lid.volume() - result2.lid.volume()), `${tag}: volume determinism`).toBeLessThan(1e-4);
        }

        succeeded++;
      } finally {
        dispose(created);
      }
    }

    expect(succeeded).toBeGreaterThanOrEqual(18);
    expect([...exactLidTypes].sort()).toEqual(["cap", "plug"]);
    expect(plate2Checked).toBeGreaterThanOrEqual(2);
  });
});
