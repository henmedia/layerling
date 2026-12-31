import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { createEggGeometry } from "@/lib/eggGeometry";
import type { EggFields } from "@/lib/eggPlan";

export async function initEggCrackKernel(): Promise<OcctKernel> {
  return OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
}

/** Volume, edges left open and the box of a geometry. */
export function meshFacts(fields: EggFields) {
  const geometry = createEggGeometry(fields);
  const p = geometry.getAttribute("position");
  const box = geometry.boundingBox!;
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2];
    volume += (p.getX(a) * (p.getY(b) * p.getZ(c) - p.getZ(b) * p.getY(c)) - p.getY(a) * (p.getX(b) * p.getZ(c) - p.getZ(b) * p.getX(c)) + p.getZ(a) * (p.getX(b) * p.getY(c) - p.getY(b) * p.getX(c))) / 6;
    const t = [id(a), id(b), id(c)];
    if (new Set(t).size < 3) continue;
    for (let k = 0; k < 3; k += 1) {
      const [from, to] = [t[k], t[(k + 1) % 3]];
      const key = from < to ? `${from}_${to}` : `${to}_${from}`;
      edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
    }
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 0).length, box };
}

const halves = (eggWidth: number, eggHeight: number, extra: EggFields): EggFields => ({ ...extra, eggWidth, eggHeight });

export const EGG_CRACK_CASES: Array<[string, EggFields]> = [
  ["as it comes", {}],
  ["three high teeth", { eggTeeth: 3, eggToothHeight: 0.6 }],
  ["24 high teeth", { eggTeeth: 24, eggToothHeight: 0.6 }],
  ["even teeth, very low", { eggTeeth: 8, eggToothHeight: 0.02 }],
  ["low", { eggCrackAt: 0.1, eggToothHeight: 0.1 }],
  ["high", { eggCrackAt: 0.9, eggTeeth: 12 }],
  ["high beside a string hole, thick wall", { eggCrackAt: 0.9, eggHole: 20, eggWall: 10 }],
  ["base and hole", { eggBase: 0.4, eggHole: 4 }],
  ["low over the widest base", { eggBase: 0.7, eggHole: 4, eggCrackAt: 0.1, eggToothHeight: 0.6 }],
  ["notches on the widest point", { eggWidest: 0.42, eggCrackAt: 0.52, eggToothHeight: 0.2 }],
  ["tips on the widest point", { eggWidest: 0.5, eggCrackAt: 0.4, eggToothHeight: 0.2, eggTeeth: 4 }],
  ["middle on the widest point", { eggWidest: 0.5, eggCrackAt: 0.5, eggTeeth: 6 }],
  ["wide groove, thin wall", { eggCrackWidth: 10, eggCrackDepth: 10, eggWall: 0.8 }],
  ["fine groove", { eggCrackWidth: 0.2, eggCrackDepth: 0.2 }],
  ["tiny", halves(2, 3, { eggHole: 0.5 })],
  ["large", halves(300, 400, { eggWidest: 0.3 })],
  ["wide", halves(120, 60, {})],
  ["round", halves(60, 60, { eggWidest: 0.5, eggTeeth: 5 })],
];

// Those that ask the most of the kernel; EGG_FIT=all does every one, in some minutes.
export const selectEggCrackCases = (names: string[]) =>
  EGG_CRACK_CASES.filter(([label]) => names.includes(label) || process.env.EGG_FIT === "all");
