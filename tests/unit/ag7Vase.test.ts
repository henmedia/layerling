import { describe, expect, it } from "vitest";
import { DEFAULTS, normalizeParams, sectionOutline, sectionTable } from "@/lib/vase/vase-geometry.mjs";
import { svgToSection } from "@/lib/vase/svg-import.mjs";

/*
 * The cross-section of a vase: whether a ray from the centre crosses the outline more than once is counted over
 * the edges near the ray only, and the largest radius is found in a loop. What sectionTable answers must not have
 * changed: it is held here against the plain way - every ray against every edge of the outline.
 */

type Settings = Record<string, unknown>;
const D = DEFAULTS as Settings;

/** Crossings of a ray with all edges, as castRay in the module counts them: outermost radius and count. */
function castAll(outline: number[][], th: number): [number, number] {
  const dx = Math.cos(th), dy = Math.sin(th);
  const m = outline.length;
  let best = 0;
  const found: number[] = [];
  for (let i = 0; i < m; i++) {
    const [x1, y1] = outline[i], [x2, y2] = outline[(i + 1) % m];
    const ex = x2 - x1, ey = y2 - y1;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-14) continue;
    const r = (x1 * ey - y1 * ex) / den;
    const s = (x1 * dy - y1 * dx) / den;
    if (s >= -1e-9 && s <= 1 + 1e-9 && r > 0) {
      if (!found.some((f) => Math.abs(f - r) < 1e-9)) found.push(r);
      if (r > best) best = r;
    }
  }
  return [best, found.length];
}

/** Star-shaped the plain way: no ray of the 4096 crosses more than once. */
function plainStarShaped(p: Settings) {
  const outline = sectionOutline(p) as number[][];
  for (let k = 0; k < 4096; k++) if (castAll(outline, (2 * Math.PI * k) / 4096)[1] > 1) return false;
  return true;
}

function random(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const drawn = (drawSymmetry: string, drawPoints: unknown, drawRepeat = 5): Settings => ({ ...D, section: "gezeichnet", drawSymmetry, drawRepeat, drawPoints });
const corner = (x: number, y: number) => ({ x, y, corner: true });

describe("cross-section of a vase: star-shaped or not", () => {
  const cases: [string, Settings][] = [];
  for (const sides of [3, 4, 5, 8, 12, 24]) for (const round of [0, 0.4, 1]) cases.push([`polygon ${sides}, rounding ${round}`, { ...D, section: "vieleck", polySides: sides, polyRound: round }]);
  for (const symmetry of ["halb", "viertel", "windmuehle", "frei"]) for (const repeat of [2, 5, 12]) cases.push([`preset ${symmetry} x${repeat}`, drawn(symmetry, null, repeat)]);
  const rand = random(11);
  for (let c = 0; c < 24; c++) {
    const n = 3 + Math.floor(rand() * 9);
    const points = Array.from({ length: n }, (_, i) => {
      // Every third outline is thrown anywhere (mostly crossing itself), the others run round the centre.
      if (c % 3 === 0) return { x: rand() * 2 - 1, y: rand() * 2 - 1, corner: rand() < 0.5 };
      const a = (-2 * Math.PI * (i + rand() * 0.6)) / n, r = 0.35 + rand() * 0.6;
      return { x: r * Math.cos(a), y: r * Math.sin(a), corner: rand() < 0.4 };
    });
    cases.push([`random outline ${c}`, drawn(c % 2 ? "frei" : "windmuehle", points, 2 + (c % 7))]);
  }
  // Corners exactly on the borders between the angle ranges the edges are sorted into (512 round the circle).
  for (const steps of [[0, 100, 300], [0, 128, 256, 384], [1, 2, 3, 200, 400], [5, 133, 261, 389, 511]]) {
    cases.push([`corners on borders ${steps.join("/")}`, drawn("frei", steps.map((j) => corner(Math.cos((2 * Math.PI * j) / 512), Math.sin((2 * Math.PI * j) / 512))))]);
  }
  // A spike down to the centre, sides that run through the centre or along a ray.
  for (const eps of [0, 1e-9, 1e-4, 1e-2]) {
    cases.push([`spike to ${eps}`, drawn("frei", [corner(1, 0), corner(eps, eps), corner(0, 1), corner(-1, 0), corner(0, -1)])]);
    cases.push([`side through the centre, off by ${eps}`, drawn("frei", [corner(-1, eps), corner(1, eps), corner(0, 1)])]);
    cases.push([`side along a ray, off by ${eps}`, drawn("frei", [corner(0.2, eps), corner(1, eps * 5), corner(0.3, 0.9), corner(-0.8, 0.1), corner(-0.1, -0.7)])]);
  }

  // Three seconds alone, more than the five allowed when the whole suite shares the machine.
  it("says for every outline what all rays against all edges say", { timeout: 30_000 }, () => {
    let star = 0, notStar = 0;
    for (const [label, p] of cases) {
      const expected = plainStarShaped(p);
      expect(sectionTable(p).starShaped, label).toBe(expected);
      if (expected) star++; else notStar++;
    }
    // Both answers must really occur, or the comparison would prove little.
    expect(star).toBeGreaterThan(20);
    expect(notStar).toBeGreaterThan(10);
  });

  it("keeps the table: largest radius 1, the radius of the outermost crossing over the largest of the outline", () => {
    for (const p of [{ ...D, section: "vieleck", polySides: 12, polyRound: 0.4 }, drawn("halb", null), drawn("frei", null)]) {
      const outline = sectionOutline(p) as number[][];
      let max = -Infinity;
      for (const [x, y] of outline) max = Math.max(max, Math.hypot(x, y));
      const result = sectionTable(p);
      expect(Object.keys(result)).toEqual(["table", "at", "starShaped", "valid", "min", "mean"]);
      expect(result.table).toBeInstanceOf(Float64Array);
      expect(result.table.length).toBe(4096);
      let min = Infinity, sum = 0;
      for (let k = 0; k < 4096; k += 1) {
        const th = (2 * Math.PI * k) / 4096;
        expect(result.table[k]).toBe(castAll(outline, th)[0] / max);
        expect(result.at(th)).toBe(Math.max(result.table[k], 0.02));
        min = Math.min(min, result.table[k]);
        sum += result.table[k];
      }
      expect(result.min).toBe(min);
      expect(result.mean).toBe(sum / 4096);
      expect(result.valid).toBe(true);
    }
  });
});

describe("outlines of very many points", () => {
  it("makes the table of a windmill of 6 blades with 120 points far apart", () => {
    const points = Array.from({ length: 120 }, (_, i) => corner(i % 2 ? 1.2 : -1.2, 1.2 - i * 0.01));
    const p = normalizeParams({ section: "gezeichnet", drawSymmetry: "windmuehle", drawRepeat: 6, drawPoints: points });
    // More points than a call takes arguments (about 125,000).
    expect((sectionOutline(p) as number[][]).length).toBeGreaterThan(250000);
    const result = sectionTable(p);
    expect(result.starShaped).toBe(false);
    let top = 0;
    for (const v of result.table) top = Math.max(top, v);
    expect(top).toBeLessThanOrEqual(1 + 1e-9);
    expect(top).toBeGreaterThan(0.5);
  });

  it("reads an SVG shape of 12,000 curve pieces as a cross-section", () => {
    const pieces = 12000;
    let d = "M 100 0";
    for (let k = 1; k <= pieces; k++) {
      const a0 = (2 * Math.PI * (k - 1)) / pieces, a1 = (2 * Math.PI * k) / pieces, am = (a0 + a1) / 2;
      const r = 100 + 5 * Math.sin(9 * a1);
      d += ` Q ${(105 * Math.cos(am)).toFixed(4)} ${(105 * Math.sin(am)).toFixed(4)} ${(r * Math.cos(a1)).toFixed(4)} ${(r * Math.sin(a1)).toFixed(4)}`;
    }
    const read = svgToSection(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-110 -110 220 220"><path d="${d} Z"/></svg>`);
    expect(read.ok).toBe(true);
    let far = 0;
    for (const pt of read.drawPoints) far = Math.max(far, Math.hypot(pt.x, pt.y));
    expect(far).toBeGreaterThan(0.9);
    expect(far).toBeLessThanOrEqual(1 + 1e-9);
  });
});
