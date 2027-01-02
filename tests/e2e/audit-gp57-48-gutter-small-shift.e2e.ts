import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { eaveEdgeIds, gutterSolids } from "@/lib/cadGutter";
import { normalizeGutter, type GutterSettings } from "@/lib/gutter";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
});

const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

function box(w: number, d: number, h: number, y = 0) {
  const ring = [
    vec(-w / 2, y, -d / 2),
    vec(-w / 2, y, d / 2),
    vec(w / 2, y, d / 2),
    vec(w / 2, y, -d / 2),
  ];
  return cad.extrude(
    cad.makeFace(cad.makeWire(ring.map((from, i) => cad.makeLineEdge(from, ring[(i + 1) % 4])))),
    0,
    h,
    0,
  );
}

function edgesOf(body: ShapeHandle) {
  const around = cad.ancestorsIndexed(body, "edge", "face");
  const faces = cad.getSubShapes(body, "face");
  return cad.getSubShapes(body, "edge").map((edge, id) => {
    const { first, last } = cad.curveParameters(edge);
    const points = [0, 0.25, 0.5, 0.75, 1].flatMap((share) => {
      const { x, y, z } = cad.curvePointAtParam(edge, first + (last - first) * share);
      return [x, y, z];
    });
    const faceIds = Array.from(around.values.subarray(around.offsets[id], around.offsets[id + 1]));
    return { id, edge, points, faceIds, selectable: true, faces: faceIds.map((face) => faces[face]) };
  });
}

describe("audit gp57-48: roof gutter downpipe on small wall shift", () => {
  it("builds valid downpipes when horizontal shift is smaller than the pipe radius", () => {
    // Flat roof with 0 mm overhang: width=16, wall=1, pipe=12 puts middle=8 and foot=0+0.5+6=6.5,
    // so shift = 1.5 mm while pipe radius r = 6 mm.
    const body = box(140, 100, 120);
    const edges = edgesOf(body);
    const eaves = new Set(eaveEdgeIds(cad, body, edges));
    const picked = edges.filter(({ id }) => eaves.has(id));

    const cases: Partial<GutterSettings>[] = [
      { shape: "round", width: 16, wall: 1, pipe: 12, pipes: "right", hollow: false, brackets: true },
      { shape: "round", width: 16, wall: 1, pipe: 12, pipes: "both", hollow: true, brackets: true },
      { shape: "box", width: 20, height: 10, wall: 1.2, pipe: 16, pipes: "left", hollow: true, brackets: true },
      // Tiny shift just above the 0.05 mm straight-drop cutoff (middle=6, foot=0.5+5.45=5.95 -> shift=0.05 mm;
      // and pipe=10.8 -> foot=5.9 -> shift=0.10 mm).
      { shape: "round", width: 12, wall: 0.5, pipe: 10.8, pipes: "right", hollow: false, brackets: false },
      { shape: "round", width: 12, wall: 0.5, pipe: 10.6, pipes: "right", hollow: true, brackets: true },
      // Larger scale small-shift pipe.
      { shape: "box", width: 40, height: 20, wall: 2, pipe: 34, pipes: "right", hollow: true, brackets: true },
    ];

    for (const over of cases) {
      const settings = normalizeGutter(over);
      const want = settings.pipes === "both" ? 2 : 1;
      const made = gutterSolids(cad, body, picked, settings);
      try {
        expect(made.missingPipes, JSON.stringify(over)).toBe(0);
        expect(made.pipes, JSON.stringify(over)).toHaveLength(want);
        expect(cad.isValid(made.gutter), JSON.stringify(over)).toBe(true);
        for (const pipe of made.pipes) {
          expect(cad.isValid(pipe), JSON.stringify(over)).toBe(true);
          expect(cad.getVolume(pipe), JSON.stringify(over)).toBeGreaterThan(0);
          // Pipe must not intersect the building wall.
          const overlap = cad.common(pipe, body);
          expect(cad.getVolume(overlap), JSON.stringify(over)).toBeLessThan(1e-3);
          cad.release(overlap);
        }
      } finally {
        cad.release(made.gutter);
        for (const pipe of made.pipes) cad.release(pipe);
      }
    }
    cad.release(body);
  });
});
