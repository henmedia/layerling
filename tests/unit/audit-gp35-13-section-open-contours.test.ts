import { describe, expect, it } from "vitest";
import { sectionSvgDocument, sliceMeshContours, tidyLoop, type SectionMesh, type SectionPoint } from "@/lib/sectionSvg";

/** An open 3-sided U-shaped wall shell from y=0 to y=10: x=0 wall, z=10 back wall, x=10 wall (open at z=0). */
function openUWallMesh(faceOrder?: readonly number[]): SectionMesh {
  const vertices: [number, number, number][] = [
    // 0..3: bottom (y=0) along U: (0,0,0) -> (0,0,10) -> (10,0,10) -> (10,0,0)
    [0, 0, 0],
    [0, 0, 10],
    [10, 0, 10],
    [10, 0, 0],
    // 4..7: top (y=10) along U
    [0, 10, 0],
    [0, 10, 10],
    [10, 10, 10],
    [10, 10, 0],
  ];
  // Consistent outward winding along the U: 3 quads = 6 triangles.
  const allFaces: [number, number, number][] = [
    // Left wall x=0: (0,0) -> (0,10)
    [0, 1, 5],
    [0, 5, 4],
    // Back wall z=10: (0,10) -> (10,10)
    [1, 2, 6],
    [1, 6, 5],
    // Right wall x=10: (10,10) -> (10,0)
    [2, 3, 7],
    [2, 7, 6],
  ];
  const faces = faceOrder ? faceOrder.map((i) => allFaces[i]) : allFaces;
  return { vertices, faces };
}

/** A flat vertical sheet of two adjacent quads in the z=0 plane (x=0..5 and x=5..10, y=0..10). */
function flatTwoQuadStrip(reversed: boolean): SectionMesh {
  const vertices: [number, number, number][] = [
    [0, 0, 0],
    [5, 0, 0],
    [10, 0, 0],
    [0, 10, 0],
    [5, 10, 0],
    [10, 10, 0],
  ];
  const faces: [number, number, number][] = reversed
    ? [
        [1, 2, 5],
        [1, 5, 4],
        [0, 1, 4],
        [0, 4, 3],
      ]
    : [
        [0, 1, 4],
        [0, 4, 3],
        [1, 2, 5],
        [1, 5, 4],
      ];
  return { vertices, faces };
}

function pointsClose(actual: readonly SectionPoint[], expected: readonly SectionPoint[]) {
  expect(actual.length).toBe(expected.length);
  for (let i = 0; i < expected.length; i++) {
    expect(actual[i].u).toBeCloseTo(expected[i].u, 5);
    expect(actual[i].v).toBeCloseTo(expected[i].v, 5);
  }
}

describe("sectionSvg open contour stitching and simplification", () => {
  it("simplifies a 3-point collinear open polyline to its two endpoints while keeping corners and closed triangles", () => {
    const collinear = tidyLoop(
      [
        { u: 0, v: 0 },
        { u: 5, v: 0 },
        { u: 10, v: 0 },
      ],
      false,
    );
    pointsClose(collinear, [
      { u: 0, v: 0 },
      { u: 10, v: 0 },
    ]);

    const corner = tidyLoop(
      [
        { u: 0, v: 0 },
        { u: 5, v: 4 },
        { u: 10, v: 0 },
      ],
      false,
    );
    expect(corner).toHaveLength(3);

    const triangle = tidyLoop(
      [
        { u: 0, v: 0 },
        { u: 10, v: 0 },
        { u: 5, v: 8 },
      ],
      true,
    );
    expect(triangle).toHaveLength(3);
  });

  it("stitches an open contour into one continuous polyline regardless of triangle order", () => {
    const baseline = sliceMeshContours(openUWallMesh(), "y", 5);
    expect(baseline).toHaveLength(1);
    expect(baseline[0].closed).toBe(false);
    expect(baseline[0].points).toHaveLength(4);

    // Permutations that start in the middle or end of the chain:
    const permutations = [
      [2, 3, 4, 5, 0, 1], // starts on back wall, left wall comes last
      [4, 5, 2, 3, 0, 1], // reversed wall order
      [3, 5, 1, 2, 4, 0], // interleaved across all three walls
    ];
    for (const order of permutations) {
      const loops = sliceMeshContours(openUWallMesh(order), "y", 5);
      expect(loops).toHaveLength(1);
      expect(loops[0].closed).toBe(false);
      pointsClose(loops[0].points, baseline[0].points);
    }
  });

  it("stitches and simplifies a two-quad collinear open strip to a single 2-point segment", () => {
    for (const reversed of [false, true]) {
      const loops = sliceMeshContours(flatTwoQuadStrip(reversed), "y", 5);
      expect(loops).toHaveLength(1);
      expect(loops[0].closed).toBe(false);
      expect(loops[0].points).toHaveLength(2);
    }
  });

  it("emits a single open subpath in sectionSvgDocument when an open shell's faces start mid-contour", () => {
    const loops = sliceMeshContours(openUWallMesh([2, 3, 4, 5, 0, 1]), "y", 5);
    const result = sectionSvgDocument([{ name: "open-shell", color: "#2266aa", loops }], "y", 5, "Open Shell");
    expect(result).not.toBeNull();
    expect(result!.loopCount).toBe(1);
    expect(result!.openCount).toBe(1);
    const pathMatch = result!.svg.match(/<path[^>]*\sd="([^"]+)"/);
    expect(pathMatch).not.toBeNull();
    const moveCommands = pathMatch![1].match(/M/g) ?? [];
    expect(moveCommands).toHaveLength(1);
  });
});
