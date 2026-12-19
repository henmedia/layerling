import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { meshForShape } from "@/lib/editorMeshCore";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { importLylProject } from "@/lib/lylProject";
import { canonicalizeShape } from "@/lib/workplaneShapes";

// A design saved with a released version must open as it was saved.
// v1.207.0.lyl was written by v1.207.0 itself (every toolbar shape, every building part model, the
// chimneys as placed before the upright pot, every SKÅDIS part, turned and stretched copies, painted
// bodies); v1.207.0.json holds what that version measured for each body: triangle count, volume,
// bounding box and painted area per colour.
// When a change to released bodies is intended and named in the changelog, renew the figures with
//   RELEASED_DESIGNS_UPDATE=1 (run this file once), and review the diff of the .json before committing.
const DIR = path.join(__dirname, "..", "fixtures", "released-designs");
const VERSIONS = ["v1.207.0"];

type Print = { name?: string; kind?: string; faces?: number; vol?: number; lo?: number[]; hi?: number[]; paint?: Record<string, number>; error?: string };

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
    return { faces: mesh.faces.length, vol: Math.abs(vol6) / 6, lo, hi, paint };
  } catch (error) {
    return { error: String(error).slice(0, 200) };
  }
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
  const colours = new Set([...Object.keys(was.paint ?? {}), ...Object.keys(now.paint ?? {})]);
  for (const colour of colours) {
    // The recorded areas are rounded to 0.001 mm² per triangle sum, so allow that much.
    if (!close(was.paint?.[colour] ?? 0, now.paint?.[colour] ?? 0, 1e-3)) out.push(`${name}: painted ${colour} ${was.paint?.[colour] ?? 0} -> ${now.paint?.[colour] ?? 0} mm²`);
  }
  return out;
}

describe("designs saved with released versions open unchanged", () => {
  for (const version of VERSIONS) {
    it(`opens every body of the ${version} corpus as that version built it`, async () => {
      const recorded: Record<string, Print> = JSON.parse(fs.readFileSync(path.join(DIR, `${version}.json`), "utf8"));
      const restored = await importLylProject(fs.readFileSync(path.join(DIR, `${version}.lyl`)));
      expect(restored.shapes.length).toBe(Object.keys(recorded).length);
      if (process.env.RELEASED_DESIGNS_UPDATE === "1") {
        const renewed = Object.fromEntries(restored.shapes.map((shape) => [shape.id, { name: recorded[shape.id]?.name, kind: shape.kind, ...fingerprint(shape) }]));
        fs.writeFileSync(path.join(DIR, `${version}.json`), JSON.stringify(renewed));
        return;
      }
      const found: string[] = [];
      for (const raw of restored.shapes) {
        const was = recorded[raw.id];
        const name = `${was?.name ?? raw.id} (${raw.kind})`;
        if (!was) { found.push(`${name}: not in the recorded figures`); continue; }
        found.push(...differences(name, was, fingerprint(raw)));
        found.push(...differences(`${name} after canonicalizeShape`, was, fingerprint(canonicalizeShape(raw) as WorkplaneShape)));
      }
      expect(found, `released bodies changed; if intended, renew with RELEASED_DESIGNS_UPDATE=1:\n${found.join("\n")}`).toEqual([]);
    }, 240_000);
  }
});
