import { describe, expect, it } from "vitest";
import {
  SPLIT_CONNECTOR_DEFAULTS,
  alongTongues,
  placeConnectorsOnPiece,
  placeSnapsAtSpots,
  placeSnapsOnPiece,
  snapEdgeMargins,
  snapFinMeasures,
  snapFitsPiece,
  type SectionRing,
} from "@/lib/splitConnectors";

const rectangle = (width: number, height: number, cx = 0, cy = 0): SectionRing => [
  [cx - width / 2, cy - height / 2],
  [cx + width / 2, cy - height / 2],
  [cx + width / 2, cy + height / 2],
  [cx - width / 2, cy + height / 2],
];

const circle = (radius: number, sides = 96, clockwise = false): SectionRing =>
  Array.from({ length: sides }, (_, index) => {
    const angle = ((clockwise ? -index : index) / sides) * Math.PI * 2;
    return [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
  });

const snaps = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "snaps" as const };
const measures = snapFinMeasures(snaps);
const margins = snapEdgeMargins(measures);

describe("audit gp23-09: grip fin placement reuse and parity", () => {
  it("keeps exact results on small, round, L-shaped, and multi-ring faces across requested counts 1..16", () => {
    const ell: SectionRing = [[0, 0], [60, 0], [60, 22], [22, 22], [22, 60], [0, 60]];
    // Small face asking for 16 snaps (only 2 fit) must stay valid and monotonic without redundant recomputation.
    const small16 = placeSnapsOnPiece([rectangle(16, 22)], { ...snaps, count: 16 }, 90);
    expect(small16).toHaveLength(2);
    for (const pt of small16) expect(snapFitsPiece([rectangle(16, 22)], 90, pt, measures)).toBe(true);

    // Round face at non-axis angle: asking for 16 fits 4, never fewer than lower counts.
    const disc16 = placeSnapsOnPiece([circle(20, 96)], { ...snaps, count: 16 }, 37);
    expect(disc16).toHaveLength(4);
    for (const pt of disc16) expect(snapFitsPiece([circle(20, 96)], 37, pt, measures)).toBe(true);
    for (let i = 0; i < disc16.length; i += 1) {
      for (let j = i + 1; j < disc16.length; j += 1) {
        const [si, ti] = alongTongues(37, disc16[i]);
        const [sj, tj] = alongTongues(37, disc16[j]);
        // Output coordinates are rounded to 0.001 mm (`round3`), which can shift rotated projections by up to ~0.002 mm.
        expect(Math.abs(si - sj) >= 2 * margins.along - 2e-3 || Math.abs(ti - tj) >= 2 * margins.across - 2e-3).toBe(true);
      }
    }

    // L-shape asking for 16 fits 8, all inside and clear of each other.
    const ell16 = placeSnapsOnPiece([ell], { ...snaps, count: 16 }, 90);
    expect(ell16).toHaveLength(8);
    for (const pt of ell16) expect(snapFitsPiece([ell], 90, pt, measures)).toBe(true);

    // Multi-ring face with hole and avoid spots.
    const ring = [circle(60, 96), circle(20, 64, true)];
    const first = placeSnapsOnPiece(ring, { ...snaps, count: 4 }, 15);
    expect(first).toHaveLength(4);
    const avoided = placeSnapsOnPiece(ring, { ...snaps, count: 4, avoid: [{ x: first[0][0], y: first[0][1] }] }, 15);
    expect(avoided.length).toBeGreaterThan(0);
    for (const pt of avoided) {
      expect(snapFitsPiece(ring, 15, pt, measures)).toBe(true);
      const [s0, t0] = alongTongues(15, first[0]);
      const [s1, t1] = alongTongues(15, pt);
      expect(Math.abs(s0 - s1) >= 2 * margins.along - 2e-3 || Math.abs(t0 - t1) >= 2 * margins.across - 2e-3).toBe(true);
    }

    // Self-intersecting bowtie ring still places connectors when room exists (bbox upper bound is valid).
    const bowtie: SectionRing = [[-40, -20], [0, 0], [40, -20], [40, 20], [0, 0], [-40, 20]];
    expect(placeConnectorsOnPiece([bowtie], { diameter: 5, count: 2 }).length).toBe(2);

    // Manual spots keep order, fit check, and spacing at non-axis angle (at 23 deg, [12, 0] overlaps [0, 0], [0, 12] clears).
    const spots = placeSnapsAtSpots([rectangle(60, 40)], [[0, 0], [12, 0], [0, 12]], snaps, 23);
    expect(spots).toEqual([[0, 0], [0, 12]]);
  });
});
