import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { getPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";

// A design saved with a released version must open as it was saved.
// v1.207.0.lyl was written by v1.207.0 itself (every toolbar shape, every building part model, the
// chimneys as placed before the upright pot, every SKÅDIS part, turned and stretched copies, painted
// bodies); v1.207.0.json holds what that version measured for each body: triangle count, volume,
// bounding box and painted area per colour.
// v1.213.0.lyl was written by v1.213.0 itself: every library shape (without the snap lock, whose tongue was changed
// afterwards), the shapes new since v1.207.0 turned and painted, and bodies with work on them: cut Multicolor groups,
// groups in a group, rounded, bevelled, hollowed, stretched, textured, painted and cut, and sketches. For groups the
// figures hold the parts as they come out when opened and the colours the view shows, for every body its own colour. The edge numbers of these bodies
// are held by releasedEdges.e2e.ts.
// When a change to released bodies is intended and named in the changelog, renew the figures with
//   RELEASED_DESIGNS_UPDATE=1 (run this file once; RELEASED_DESIGNS_UPDATE=v1.213.0 renews those figures alone), and review the diff of the .json before committing.
const DIR = path.join(__dirname, "..", "fixtures", "released-designs");
// The first figures were taken without Manifold and the fonts: building parts and boards not yet united, texts empty.
// "v1.207.0-united" holds the same design as v1.213.0 showed it with both loaded, as in the editor. It comes after the
// first, which must run before they are loaded.
const SETS = [
  { design: "v1.207.0", figures: "v1.207.0", loaded: false },
  { design: "v1.207.0", figures: "v1.207.0-united", loaded: true },
  { design: "v1.213.0", figures: "v1.213.0", loaded: true },
];

type Print = { color?: string; shown?: Record<string, number>; parts?: Print[]; name?: string; kind?: string; faces?: number; vol?: number; lo?: number[]; hi?: number[]; paint?: Record<string, number>; error?: string };

function fingerprint(shape: WorkplaneShape): Print {
  try {
    const mesh = meshForShape(shape);
    let vol6 = 0;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const v of mesh.vertices) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
    for (const [a, b, c] of mesh.faces) {
      const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
      vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
    }
    let paint: Record<string, number> | undefined;
    if (shape.paint?.length) {
      const painted = paintedWorldMesh(shape);
      const sums: Record<string, number> = {};
      if (painted) painted.mesh.faces.forEach(([a, b, c], i) => {
        const p0 = painted.mesh.vertices[a], p1 = painted.mesh.vertices[b], p2 = painted.mesh.vertices[c];
        const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
        const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        const key = painted.faceColors[i] ?? "none";
        sums[key] = (sums[key] ?? 0) + area;
      });
      paint = sums;
    }
    return { color: shape.color, faces: mesh.faces.length, vol: Math.abs(vol6) / 6, lo, hi, paint };
  } catch (error) {
    return { error: String(error).slice(0, 200) };
  }
}

const cutMulticolor = (shape: WorkplaneShape) => Boolean(shape.multicolor && shape.importedMesh && shape.groupedShapes?.length);

/** The area of each colour the view shows on a cut Multicolor group. */
function shownColours(shape: WorkplaneShape) {
  const geometry = getPartColoredMeshGeometry(shape);
  if (!geometry) return undefined;
  const at = geometry.getAttribute("position"), colour = geometry.getAttribute("color");
  const sums: Record<string, number> = {};
  const triangle = new THREE.Triangle();
  for (let i = 0; i < at.count; i += 3) {
    triangle.a.fromBufferAttribute(at, i); triangle.b.fromBufferAttribute(at, i + 1); triangle.c.fromBufferAttribute(at, i + 2);
    const key = `#${new THREE.Color(colour.getX(i), colour.getY(i), colour.getZ(i)).getHexString()}`;
    sums[key] = (sums[key] ?? 0) + triangle.getArea();
  }
  return sums;
}

/** The body, and of a group what it shows and the parts that come out when it is opened. */
function wholePrint(shape: WorkplaneShape): Print {
  return {
    ...fingerprint(shape),
    ...(cutMulticolor(shape) ? { shown: shownColours(shape) } : {}),
    ...(shape.groupedShapes?.length ? { parts: restoreGroupedChildren(shape).map(wholePrint) } : {}),
  };
}

const close = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a));

function differences(name: string, was: Print, now: Print): string[] {
  if (was.error || now.error) return !!was.error !== !!now.error ? [`${name}: error "${was.error ?? ""}" -> "${now.error ?? ""}"`] : [];
  const out: string[] = [];
  if (was.faces !== now.faces) out.push(`${name}: triangles ${was.faces} -> ${now.faces}`);
  if (!close(was.vol!, now.vol!, 1e-6)) out.push(`${name}: volume ${was.vol!.toFixed(4)} -> ${now.vol!.toFixed(4)}`);
  for (let i = 0; i < 3; i++) {
    if (!close(was.lo![i], now.lo![i], 1e-6) || !close(was.hi![i], now.hi![i], 1e-6)) { out.push(`${name}: bounding box [${was.lo}]..[${was.hi}] -> [${now.lo}]..[${now.hi}]`); break; }
  }
  // The body's own colour, which its unpainted faces ("none") have; the figures of v1.207.0 hold none.
  if (was.color && was.color !== now.color) out.push(`${name}: colour ${was.color} -> ${now.color}`);
  const colours = new Set([...Object.keys(was.paint ?? {}), ...Object.keys(now.paint ?? {})]);
  for (const colour of colours) {
    // The recorded areas are rounded to 0.001 mm² per triangle sum, so allow that much.
    if (!close(was.paint?.[colour] ?? 0, now.paint?.[colour] ?? 0, 1e-3)) out.push(`${name}: painted ${colour} ${was.paint?.[colour] ?? 0} -> ${now.paint?.[colour] ?? 0} mm²`);
  }
  for (const colour of new Set([...Object.keys(was.shown ?? {}), ...Object.keys(now.shown ?? {})])) {
    if (!close(was.shown?.[colour] ?? 0, now.shown?.[colour] ?? 0, 1e-3)) out.push(`${name}: shows ${colour} ${was.shown?.[colour] ?? 0} -> ${now.shown?.[colour] ?? 0} mm²`);
  }
  // The figures of v1.207.0 hold no groups.
  if ((was.parts?.length ?? 0) !== (now.parts?.length ?? 0)) out.push(`${name}: parts ${was.parts?.length ?? 0} -> ${now.parts?.length ?? 0}`);
  else was.parts?.forEach((part, i) => out.push(...differences(`${name} part ${i + 1}`, part, now.parts![i])));
  return out;
}

/** The design after something else in it was changed: one more body, saved and opened again. */
async function savedAgain(shapes: WorkplaneShape[]) {
  const other = { id: "other", name: "other", kind: "box", color: "#123456", x: 300, z: 300, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0 } as WorkplaneShape;
  const all = [...shapes, other];
  const saved = await exportLylProject({ projectId: "p", projectName: "Released", createdAt: 1, modifiedAt: 2, shapes: all, history: [editorHistoryEntry(all, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
  forgetProjectPackingCaches();
  const { shapes: opened } = await importLylProject(saved);
  expect(opened.at(-1)!.id).toBe("other");
  return opened.slice(0, -1);
}

async function loadManifoldAndFonts() {
  setManifoldAssetBase(pathToFileURL(path.resolve("apps/web/public") + path.sep).href);
  await getManifoldRuntime();
  await loadTextFonts();
}

describe("designs saved with released versions open unchanged", () => {
  for (const { design, figures, loaded } of SETS) {
    it(`opens every body of the ${design} corpus as that version built it (${figures})`, async () => {
      if (loaded) await loadManifoldAndFonts();
      const file = path.join(DIR, `${figures}.json`);
      const recorded: Record<string, Print> = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
      const restored = await importLylProject(new Uint8Array(fs.readFileSync(path.join(DIR, `${design}.lyl`))));
      if (["1", figures].includes(process.env.RELEASED_DESIGNS_UPDATE ?? "")) {
        const renewed = Object.fromEntries(restored.shapes.map((shape) => [shape.id, { name: recorded[shape.id]?.name, kind: shape.kind, ...wholePrint(shape) }]));
        fs.writeFileSync(file, JSON.stringify(renewed));
        return;
      }
      expect(restored.shapes.length).toBe(Object.keys(recorded).length);
      const found: string[] = [];
      for (const raw of restored.shapes) {
        const was = recorded[raw.id];
        const name = `${was?.name ?? raw.id} (${raw.kind})`;
        if (!was) { found.push(`${name}: not in the recorded figures`); continue; }
        found.push(...differences(name, was, wholePrint(raw)));
        found.push(...differences(`${name} after canonicalizeShape`, was, wholePrint(canonicalizeShape(raw) as WorkplaneShape)));
      }
      for (const again of await savedAgain(restored.shapes)) found.push(...differences(`${recorded[again.id]?.name ?? again.id} (${again.kind}) saved again`, recorded[again.id] ?? {}, wholePrint(again)));
      expect(found, `released bodies changed; if intended, renew with RELEASED_DESIGNS_UPDATE=1:\n${found.join("\n")}`).toEqual([]);
    }, 240_000);
  }
});
