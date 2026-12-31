import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { unzipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  exportBodiesWithLooseHoles,
  exportSolidVolume,
  groupedShape,
  separateBundleParts,
  splitShapeByPlane,
  targetsToManifoldSolid,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { boundsForShapes, meshForShape, setManifoldAssetBase, type MeshData } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { buildSectionMeshes } from "@/lib/sectionMeshes";
import { clearanceCheckShapes } from "@/lib/clearanceCheck";
import { generateDrawing } from "@/lib/drawingExport";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { clipboardShape, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, serializeShapesForSync, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { decodeClipboardPayload, encodeClipboardPayload } from "@/lib/clipboardPayload";
import { placeCustomShape } from "@/lib/customShapePackage";
import { loadTextFonts } from "@/lib/textFonts";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import type { WorkplaneShape } from "@/types/layerling";

type Stats = {
  vol: number;
  bbox: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
  tris: number;
};

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await loadTextFonts();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function statsFromTriangles(
  getTri: (i: number) => [[number, number, number], [number, number, number], [number, number, number]],
  count: number,
): Stats {
  let vol = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count; i++) {
    const [v0, v1, v2] = getTri(i);
    vol +=
      (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) +
        v0[1] * (v1[2] * v2[0] - v1[0] * v2[2]) +
        v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) /
      6;
    for (const v of [v0, v1, v2]) {
      if (v[0] < minX) minX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] > maxZ) maxZ = v[2];
    }
  }
  return {
    vol,
    bbox: count > 0 ? [maxX - minX, maxY - minY, maxZ - minZ] : [0, 0, 0],
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    tris: count,
  };
}

function statsFromMesh(mesh: MeshData): Stats {
  return statsFromTriangles((i) => {
    const [a, b, c] = mesh.faces[i]!;
    return [mesh.vertices[a]!, mesh.vertices[b]!, mesh.vertices[c]!];
  }, mesh.faces.length);
}

function statsFromMeshes(meshes: readonly MeshData[]): Stats {
  let vol = 0;
  let tris = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const m of meshes) {
    const s = statsFromMesh(m);
    vol += s.vol;
    tris += s.tris;
    if (s.tris > 0) {
      minX = Math.min(minX, s.min[0]); minY = Math.min(minY, s.min[1]); minZ = Math.min(minZ, s.min[2]);
      maxX = Math.max(maxX, s.max[0]); maxY = Math.max(maxY, s.max[1]); maxZ = Math.max(maxZ, s.max[2]);
    }
  }
  return {
    vol,
    bbox: tris > 0 ? [maxX - minX, maxY - minY, maxZ - minZ] : [0, 0, 0],
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    tris,
  };
}

function statsFromShapes(shapes: readonly WorkplaneShape[]): Stats {
  return statsFromMeshes(shapes.filter((s) => !s.hole && !s.hidden).map(meshForShape));
}

function statsFromViewport(shape: WorkplaneShape): Stats {
  const obj = createShapeObject(shape, false, undefined, false, undefined, 0, true);
  obj.updateMatrixWorld(true);
  let vol = 0;
  let tris = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  obj.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (child.userData.isEdgeLine || child.userData.isOutline || child.userData.isOverlay) return;
    const geom = child.geometry as THREE.BufferGeometry;
    const pos = geom?.getAttribute("position");
    if (!pos) return;
    const idx = geom.getIndex();
    const m = child.matrixWorld;
    const negDet = m.determinant() < 0;
    const count = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    for (let i = 0; i < count; i++) {
      const a = idx ? idx.getX(i * 3) : i * 3;
      const b = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
      const c = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
      v0.fromBufferAttribute(pos, a).applyMatrix4(m);
      v1.fromBufferAttribute(pos, negDet ? c : b).applyMatrix4(m);
      v2.fromBufferAttribute(pos, negDet ? b : c).applyMatrix4(m);
      vol +=
        (v0.x * (v1.y * v2.z - v1.z * v2.y) +
          v0.y * (v1.z * v2.x - v1.x * v2.z) +
          v0.z * (v1.x * v2.y - v1.y * v2.x)) /
        6;
      tris++;
      for (const v of [v0, v1, v2]) {
        if (v.x < minX) minX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.z < minZ) minZ = v.z;
        if (v.x > maxX) maxX = v.x;
        if (v.y > maxY) maxY = v.y;
        if (v.z > maxZ) maxZ = v.z;
      }
    }
  });
  return {
    vol,
    bbox: tris > 0 ? [maxX - minX, maxY - minY, maxZ - minZ] : [0, 0, 0],
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    tris,
  };
}

function statsFromStl(bytes: Uint8Array): Stats {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(80, true);
  return statsFromTriangles((i) => {
    const base = 84 + i * 50 + 12;
    return [
      [view.getFloat32(base, true), view.getFloat32(base + 8, true), -view.getFloat32(base + 4, true)],
      [view.getFloat32(base + 12, true), view.getFloat32(base + 20, true), -view.getFloat32(base + 16, true)],
      [view.getFloat32(base + 24, true), view.getFloat32(base + 32, true), -view.getFloat32(base + 28, true)],
    ];
  }, count);
}

function statsFrom3mf(bytes: Uint8Array): Stats {
  const files = unzipSync(bytes);
  const modelKey = Object.keys(files).find((k) => k.endsWith(".model"))!;
  const xml = new TextDecoder().decode(files[modelKey]!);
  let vol = 0, tris = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const meshRe = /<mesh>([\s\S]*?)<\/mesh>/g;
  let m: RegExpExecArray | null;
  while ((m = meshRe.exec(xml)) !== null) {
    const body = m[1]!;
    const verts: [number, number, number][] = [];
    const vRe = /<vertex\s+x="([^"]+)"\s+y="([^"]+)"\s+z="([^"]+)"/g;
    let vm: RegExpExecArray | null;
    while ((vm = vRe.exec(body)) !== null) verts.push([Number(vm[1]), Number(vm[3]), -Number(vm[2])]);
    const faces: [number, number, number][] = [];
    const tRe = /<triangle\s+v1="(\d+)"\s+v2="(\d+)"\s+v3="(\d+)"/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(body)) !== null) faces.push([Number(tm[1]), Number(tm[2]), Number(tm[3])]);
    const s = statsFromTriangles((i) => {
      const [a, b, c] = faces[i]!;
      return [verts[a]!, verts[b]!, verts[c]!];
    }, faces.length);
    vol += s.vol;
    tris += s.tris;
    if (s.tris > 0) {
      minX = Math.min(minX, s.min[0]); minY = Math.min(minY, s.min[1]); minZ = Math.min(minZ, s.min[2]);
      maxX = Math.max(maxX, s.max[0]); maxY = Math.max(maxY, s.max[1]); maxZ = Math.max(maxZ, s.max[2]);
    }
  }
  return {
    vol,
    bbox: tris > 0 ? [maxX - minX, maxY - minY, maxZ - minZ] : [0, 0, 0],
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    tris,
  };
}

function statsFromObj(bytes: Uint8Array): Stats {
  const text = new TextDecoder().decode(bytes);
  const verts: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("v ")) {
      const p = line.trim().split(/\s+/);
      verts.push([Number(p[1]), Number(p[3]), -Number(p[2])]);
    } else if (line.startsWith("f ")) {
      const p = line.trim().split(/\s+/).slice(1).map((tok) => Number(tok.split("/")[0]) - 1);
      for (let i = 1; i + 1 < p.length; i++) faces.push([p[0]!, p[i]!, p[i + 1]!]);
    }
  }
  return statsFromTriangles((i) => {
    const [a, b, c] = faces[i]!;
    return [verts[a]!, verts[b]!, verts[c]!];
  }, faces.length);
}

function expectCloseStats(label: string, ref: Stats, got: Stats, volTol = 0.001, boxTol = 0.001) {
  const relVol = Math.abs(got.vol - ref.vol) / Math.max(1e-6, Math.abs(ref.vol));
  expect(relVol, `${label} volume`).toBeLessThan(volTol);
  for (let i = 0; i < 3; i++) {
    const relBox = Math.abs(got.bbox[i]! - ref.bbox[i]!) / Math.max(1e-6, ref.bbox[i]!);
    expect(relBox, `${label} bbox[${i}]`).toBeLessThan(boxTol);
  }
}

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeBundle(parts: WorkplaneShape[], name = "bundle", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts)!;
  return canonicalizeShape({ ...g, name, groupOperation: "bundle", ...extra });
}

function makeGroup(parts: WorkplaneShape[], name = "group", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts)!;
  return canonicalizeShape({ ...g, name, ...extra });
}

function stretch(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const w = shapeWidth(shape) * sx;
  const h = shape.height * sy;
  const d = shapeDepth(shape) * sz;
  return canonicalizeShape({ ...shape, width: w, height: h, depth: d, size: Math.max(w, d) });
}

describe("audit gp48-51: fast 100-combination shown-vs-consumer matrix", () => {
  it("verifies >= 100 telling shape/state x consumer combinations within 0.1%", async () => {
    let checks = 0;

    // 1. 12 telling library shapes inside resized bundles (even & uneven) -> visibleExportShapes (24 checks)
    const bundleAssetIds = [
      "tube", "roundedBox", "spring", "hinge", "pipeFitting", "skadis",
      "bentTube", "gear", "thread", "text", "braille", "pictureFrame",
    ];
    for (const id of bundleAssetIds) {
      const base = makeAsset(id, 0, 0);
      const spacer = makeAsset("box", shapeWidth(base) + 40, 0, { width: 10, depth: 10, height: 10 });
      for (const [sx, sy, sz] of [[1.25, 1.25, 1.25], [1.3, 0.9, 0.8]] as const) {
        const b = stretch(makeBundle([base, spacer], `b-${id}`), sx, sy, sz);
        const ref = statsFromMesh(meshForShape(b));
        const exp = statsFromShapes(visibleExportShapes([b]).visible);
        expectCloseStats(`bundle:${id}:${sx}/${sy}/${sz}`, ref, exp);
        checks++;
      }
    }

    // 2. 10 telling complex states x 8 consumers (viewport, STL, 3MF, OBJ, estimate, section, clearance, drawing/bounds/roundtrips) = 80+ checks
    const complexStates: Array<{
      name: string;
      checkViewport?: boolean;
      checkSeparate?: boolean;
      build: () => Promise<WorkplaneShape> | WorkplaneShape;
    }> = [
      {
        name: "resized-bundle-tubes-even",
        checkViewport: true,
        checkSeparate: true,
        build: () => stretch(makeBundle([makeAsset("tube", -20, 0), makeAsset("tube", 20, 0)]), 1.25, 1.25, 1.25),
      },
      {
        name: "resized-bundle-turned-mirrored",
        checkViewport: true,
        checkSeparate: true,
        build: () => canonicalizeShape({
          ...stretch(makeBundle([makeAsset("tube", -20, 0), makeAsset("wedge", 20, 0)]), 1.3, 1.1, 0.9),
          rotation: 35,
          rotationX: 20,
          mirrorX: true,
        }),
      },
      {
        name: "nested-rotated-bundle-uneven",
        checkViewport: true,
        build: () => {
          const inner = canonicalizeShape({
            ...makeBundle([makeAsset("tube", -15, 0), makeAsset("box", 15, 0)], "inner"),
            rotation: 37,
          });
          return stretch(makeBundle([inner, makeAsset("box", 60, 0)], "outer"), 1.4, 1.0, 0.8);
        },
      },
      {
        name: "resized-bundle-twisted-with-hole",
        checkSeparate: true,
        build: () => canonicalizeShape({
          ...stretch(makeBundle([
            makeAsset("box", 0, 0, { width: 30, depth: 30, height: 20 }),
            makeAsset("cylinder", 0, 0, { width: 10, depth: 10, height: 24, hole: true }),
          ]), 1.2, 1.2, 1.2),
          extrudeTwist: 45,
        }),
      },
      {
        name: "resized-bundle-tapered-no-hole",
        checkViewport: true,
        build: () => canonicalizeShape({
          ...stretch(makeBundle([makeAsset("tube", -20, 0), makeAsset("box", 20, 0)]), 1.2, 1.2, 1.2),
          taperScale: 0.7,
        }),
      },
      {
        name: "resized-bundle-painted-multicolor",
        checkViewport: true,
        build: () => {
          const t = makeAsset("tube", -20, 0, { color: "#3498db" });
          const m = meshForShape(t);
          const painted = withFaceColors(t, m.faces.map((_, i) => (i % 2 === 0 ? "#ff0000" : "#3498db")));
          return stretch(makeBundle([painted, makeAsset("box", 20, 0, { color: "#2ecc71" })]), 1.25, 1.25, 1.25);
        },
      },
      {
        name: "resized-group-with-hole-turned",
        checkViewport: true,
        build: async () => {
          const box = makeAsset("box", 0, 0, { width: 30, depth: 30, height: 20 });
          const hole = makeAsset("cylinder", 0, 0, { width: 12, depth: 12, height: 24, hole: true });
          const built = await buildGroupedShapeFromSelection([box, hole], 50000);
          return canonicalizeShape({ ...stretch(built.group!, 1.3, 0.9, 1.2), rotation: 25, rotationX: 15 });
        },
      },
      {
        name: "resized-group-no-holes-uneven",
        checkViewport: true,
        build: () => stretch(makeGroup([makeAsset("tube", -20, 0), makeAsset("roundedBox", 25, 0)]), 1.3, 1.0, 0.8),
      },
      {
        name: "single-box-taper-twist-lean",
        checkViewport: true,
        build: () => makeAsset("box", 0, 0, { width: 20, depth: 20, height: 30, taperScale: 0.7, extrudeTwist: 40, extrudeLeanX: 8 }),
      },
      {
        name: "single-braille",
        checkViewport: true,
        build: () => makeAsset("braille", 0, 0),
      },
    ];

    for (const st of complexStates) {
      const shape = await st.build();
      const ref = statsFromMesh(meshForShape(shape));
      const { visible } = visibleExportShapes([shape]);

      if (st.checkViewport) {
        expectCloseStats(`${st.name}:viewport`, ref, statsFromViewport(shape));
        checks++;
      }

      // STL
      const stl = await meshExportFile(visible, "stl", st.name);
      expectCloseStats(`${st.name}:STL`, ref, statsFromStl(stl.bytes));
      checks++;

      // 3MF
      const tmf = await meshExportFile(visible, "3mf", st.name);
      expectCloseStats(`${st.name}:3MF`, ref, statsFrom3mf(tmf.bytes));
      checks++;

      // OBJ
      const obj = await meshExportFile(visible, "obj", st.name);
      expectCloseStats(`${st.name}:OBJ`, ref, statsFromObj(obj.bytes));
      checks++;

      // Estimate
      const est = await exportSolidVolume([shape]);
      expect(Math.abs(est.volumeMm3 - ref.vol) / ref.vol, `${st.name}:estimate`).toBeLessThan(0.001);
      checks++;

      // Section
      const sec = await buildSectionMeshes([shape]);
      expectCloseStats(`${st.name}:section`, ref, statsFromMeshes(sec.meshes));
      checks++;

      // Clearance shapes
      const clr = await clearanceCheckShapes([shape]);
      expectCloseStats(`${st.name}:clearance`, ref, statsFromShapes(clr));
      checks++;

      // Drawing overall bbox
      const draw = generateDrawing(visible.filter((s) => !s.hole).map(meshForShape), st.name);
      const front = draw.views.find((v) => v.id === "F")!.projection;
      const top = draw.views.find((v) => v.id === "T")!.projection;
      expect(Math.abs(front.width - ref.bbox[0]) / ref.bbox[0], `${st.name}:drawingW`).toBeLessThan(0.001);
      expect(Math.abs(front.height - ref.bbox[1]) / ref.bbox[1], `${st.name}:drawingH`).toBeLessThan(0.001);
      expect(Math.abs(top.height - ref.bbox[2]) / ref.bbox[2], `${st.name}:drawingD`).toBeLessThan(0.001);
      checks++;

      // Save & open + Clipboard + My Shapes
      const saved = (JSON.parse(serializeShapesForSync([shape])) as WorkplaneShape[]).map(canonicalizeShape);
      expectCloseStats(`${st.name}:save+open`, ref, statsFromShapes(saved));
      checks++;

      const decoded = decodeClipboardPayload(encodeClipboardPayload(serializeShapesForSync([shape]), Date.now()));
      const pasted = (decoded!.shapes as unknown[]).map(clipboardShape).filter((x): x is WorkplaneShape => x !== null);
      expectCloseStats(`${st.name}:clipboard`, ref, statsFromShapes(pasted));
      checks++;

      const placed = placeCustomShape({ shapes: [shape] }, { x: 50, y: 0, z: 50 }, []);
      expectCloseStats(`${st.name}:myShapes`, ref, statsFromShapes(placed.shapes));
      checks++;

      if (st.checkSeparate) {
        expectCloseStats(`${st.name}:separate`, ref, statsFromShapes(separateBundleParts(shape)));
        checks++;
      }

      // Bounds (for shapes without holes that extend past solids)
      if (!st.name.includes("with-hole")) {
        const b = boundsForShapes([shape]);
        expect(Math.abs((b.maxX - b.minX) - ref.bbox[0]) / ref.bbox[0], `${st.name}:boundsX`).toBeLessThan(0.001);
        expect(Math.abs((b.maxY - b.minY) - ref.bbox[1]) / ref.bbox[1], `${st.name}:boundsY`).toBeLessThan(0.001);
        expect(Math.abs((b.maxZ - b.minZ) - ref.bbox[2]) / ref.bbox[2], `${st.name}:boundsZ`).toBeLessThan(0.001);
        checks++;
      }
    }

    // 3. Split & Cut-as-a-hole on resized bundle
    const tubeBundle = stretch(makeBundle([makeAsset("tube", -15, 0), makeAsset("tube", 15, 0)]), 1.25, 1.25, 1.25);
    const tubeRef = statsFromMesh(meshForShape(tubeBundle));
    const sp = await splitShapeByPlane(tubeBundle, { axis: "x", normal: [1, 0, 0], position: 0 });
    expectCloseStats("split:resized-bundle", tubeRef, statsFromShapes(sp.parts!), 0.005, 0.005);
    checks++;

    const host = makeAsset("box", 0, 0, { width: 120, depth: 80, height: 40, elevation: -5 });
    const cutVis = visibleExportShapes([host, canonicalizeShape({ ...tubeBundle, hole: true })]).visible;
    const cutRes = await exportBodiesWithLooseHoles(cutVis);
    const removed = 120 * 80 * 40 - statsFromMeshes(cutRes.meshes).vol;
    expect(Math.abs(removed - tubeRef.vol) / tubeRef.vol, "cut-as-hole:resized-bundle").toBeLessThan(0.002);
    checks++;

    // Ensure at least 100 telling combinations were verified
    expect(checks).toBeGreaterThanOrEqual(100);
  }, 30_000);
});
