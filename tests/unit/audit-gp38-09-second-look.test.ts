import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { measuredShapeExtent, quaternionForShape } from "@/components/workplane/ViewportOverlays";
import { arrayOverallSize } from "@/lib/arrayOverallSize";
import { clearUnplacedMeshCache, framingMeshForShape, shapePlacementOf, visitFramingShapeVertices } from "@/lib/editorMeshCore";
import { historyTotalBytes } from "@/lib/historyStepSizes";
import { shapedCylinderPlan } from "@/lib/shapedCylinder";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const body = (over: Partial<WorkplaneShape>) => ({ id: "a", name: "a", kind: "box", color: "#3b82f6", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over }) as WorkplaneShape;

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe("audit gp38-09, second look: the faster paths give what the slower ones gave", () => {
  afterEach(clearUnplacedMeshCache);

  it("measures every body with corners of its own making as its mesh reaches, whatever its settings", () => {
    const random = mulberry32(38_09);
    const pick = <Value,>(values: readonly Value[]) => values[Math.floor(random() * values.length)];
    const kinds = ["box", "cylinder", "ellipse", "polygon", "cone", "tube", "ring", "corrugatedSheet", "profileBar", "shapedCylinder"] as const;
    for (let i = 0; i < 800; i += 1) {
      const shape = canonicalizeShape(body({
        kind: kinds[i % kinds.length],
        width: 3 + random() * 150, depth: 3 + random() * 150, height: 1 + random() * 80, x: random() * 90, z: random() * 90, elevation: random() * 30,
        rotation: random() * 360, rotationX: pick([0, 90, 33.3]), rotationZ: pick([0, 90, 71.7]), mirrorX: random() < 0.3, mirrorY: random() < 0.3, mirrorZ: random() < 0.3,
        sides: pick([undefined, 3, 4, 5, 7, 12, 64]), hole: random() < 0.3, polygonFlat: random() < 0.5, cornerFillet: pick([undefined, 0, 1.5]), radius: pick([undefined, 0, 1]), bevel: pick([undefined, 1, 4]),
        topRadius: pick([undefined, 0, 4]), baseRadius: pick([undefined, 9]), cylinderAngle: pick([undefined, undefined, 200]), drillPointAngle: pick([undefined, undefined, 118]), cornerRelief: pick([undefined, undefined, 2]),
        flareTop: pick([undefined, undefined, 2]), boxFrame: pick([undefined, undefined, true]), extrudeTwist: pick([undefined, undefined, undefined, 40]), taperTopScale: pick([undefined, undefined, undefined, 0.5]),
        corrugatedType: pick(["wave", "trapezoid", "rib", "rPanel", "agPanel", "seam"]), profileBarType: pick(["i", "t", "u", "z", "l", "omega", "slotted", "insert"]), profileBarDouble: random() < 0.3, profileBarClearance: pick([undefined, 0, 0.4]), shapedSide: pick([undefined, 30]), shapedTop: pick([undefined, 0, 3]), shapedWall: pick([undefined, 2]),
      } as Partial<WorkplaneShape>));
      const reach = (each: (visit: (x: number, y: number, z: number) => void) => void) => {
        const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        each((...at) => at.forEach((value, axis) => { box[axis] = Math.min(box[axis], value); box[axis + 3] = Math.max(box[axis + 3], value); }));
        return box;
      };
      let taken = false;
      const direct = reach((visit) => { taken = visitFramingShapeVertices(shape, visit); });
      if (!taken) continue;
      const mesh = reach((visit) => framingMeshForShape(shape).vertices.forEach(([x, y, z]) => visit(x, y, z)));
      direct.forEach((value, side) => expect(Math.abs(value - mesh[side]), `${shape.kind} #${i} side ${side}`).toBeLessThan(1e-9));
    }
  });

  it("builds a body that is turned step by step once", () => {
    const gear = canonicalizeShape(body({ kind: "gear" }));
    const parts: unknown[] = [];
    const spy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose").mockImplementation(function (this: THREE.BufferGeometry) { parts.push(this); });
    try {
      visitFramingShapeVertices({ ...gear, rotation: 1 }, () => undefined);
      const built = parts.length;
      expect(built).toBeGreaterThan(0);
      for (let rotation = 2; rotation < 6; rotation += 1) visitFramingShapeVertices({ ...gear, rotation }, () => undefined);
      expect(parts.length).toBe(built);
    } finally {
      spy.mockRestore();
    }
  });

  it("measures a leaning box by its mesh, to the last digits", () => {
    const shape = canonicalizeShape(body({ width: 140.3, depth: 97.1, height: 33.7, rotationX: 31, rotation: 17 }));
    const axis = new THREE.Vector3(0.3, 0.8, -0.5).normalize();
    const got = measuredShapeExtent(shape, axis, axis, axis, new THREE.Vector3());
    const along = framingMeshForShape(shape).vertices.map(([x, y, z]) => x * axis.x + y * axis.y + z * axis.z);
    expect(Math.abs(got.min.x - Math.min(...along))).toBeLessThan(1e-10);
    expect(Math.abs(got.max.x - Math.max(...along))).toBeLessThan(1e-10);
  });

  it("takes a point back into the body exactly as the matrix does", () => {
    const random = mulberry32(5);
    for (let i = 0; i < 500; i += 1) {
      const shape = body({ x: random() * 90, z: random() * 90, elevation: random() * 30, rotation: random() * 360, rotationX: random() * 360, rotationZ: random() * 90 });
      const euler = new THREE.Euler(...[shape.rotationX!, shape.rotation!, shape.rotationZ!].map(THREE.MathUtils.degToRad) as [number, number, number], "XYZ");
      const inverse = new THREE.Matrix4().makeRotationFromEuler(euler).invert();
      if (new THREE.Quaternion().setFromEuler(euler).angleTo(quaternionForShape(shape)) > 1e-6) continue;
      const at = [random() * 50, random() * 50, random() * 50] as const;
      const want = new THREE.Vector3(at[0] - shape.x, at[1] - shape.elevation! - 10, at[2] - shape.z).applyMatrix4(inverse);
      expect(shapePlacementOf(shape).unplace(at)).toEqual([want.x, want.y + 10, want.z]);
    }
  });

  it("keeps the outline of a shaped cylinder to the last digits, not scaled up from a rounded one", () => {
    const { outer } = shapedCylinderPlan({ width: 31.7, depth: 47.3, height: 20 }, { shapedSide: 40, shapedWidest: 40, shapedFullness: 25 });
    expect(outer).toHaveLength(106);
    for (const [at, x, z] of [[3, 2.7702533365465523, -23.56096293488434], [11, 10.24575355129737, -22.902772975920914], [20, 14.59517241655376, -17.450437895685525]]) {
      expect(Math.abs(outer[at].x - x)).toBeLessThan(1e-12);
      expect(Math.abs(outer[at].z - z)).toBeLessThan(1e-12);
    }
  });

  it("has no overall size for copies with an offset that is no number", () => {
    const foot = { minY: 0, maxY: 5, outline: [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }] };
    for (const bad of [{ dx: NaN }, { dy: NaN }, { dz: NaN }]) {
      expect(arrayOverallSize([foot], [{ at: 0, degrees: 0, dx: 9, dy: 0, dz: 0, ...bad }], { x: 0, y: 0 })).toBeNull();
      expect(arrayOverallSize([foot], [{ at: 0, degrees: 30, dx: 9, dy: 0, dz: 0, ...bad }], { x: 0, y: 0 })).toBeNull();
    }
  });

  it("counts a history with a body whose texture layers are null", () => {
    const shape = body({ surfaceTextureLayers: null } as unknown as Partial<WorkplaneShape>);
    expect(historyTotalBytes([{ shapes: [shape], selectedIds: [] } as never])).toBeGreaterThan(0);
  });

  it("finds the picture of a design whose umlaut was written another way, where the file system does", () => {
    if (!hasPhp) return;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "layerling-gp38-09-umlaut-"));
    try {
      const thumbnails = path.join(root, ".thumbnails");
      fs.mkdirSync(thumbnails);
      const seconds = 1_700_000_000;
      const wanted: Record<string, boolean> = {};
      for (const [design, picture] of [["Übung.lyl", "übung.lyl"], ["Café.lyl", "Cafe\u0301.lyl"], ["Box.lyl", "box.lyl"]]) {
        fs.writeFileSync(path.join(root, design), "body");
        fs.utimesSync(path.join(root, design), seconds, seconds);
        const ending = `.4-${(seconds * 1_000_000).toString(16)}.png`;
        fs.writeFileSync(path.join(thumbnails, picture + ending), "png");
        wanted[design] = fs.existsSync(path.join(thumbnails, design + ending));
      }
      const script = "putenv('LAYERLING_SHARED_PROJECTS_DIR=' . $argv[1]); $_SERVER['REQUEST_METHOD'] = 'GET'; $_SERVER['HTTP_HOST'] = '127.0.0.1'; $_SERVER['SCRIPT_NAME'] = '/store.php'; $_GET = []; require $argv[2];";
      const listed = JSON.parse(execFileSync("php", ["-n", "-r", script, root, path.join(process.cwd(), "apps/web/public/store.php")], { encoding: "utf8" })) as { projects: Array<{ fileName: string; thumbnailUrl?: string }> };
      expect(Object.fromEntries(listed.projects.map((project) => [project.fileName.normalize("NFC"), Boolean(project.thumbnailUrl)]))).toEqual(wanted);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
