import type { ShapedCylinderFields } from "@/lib/shapedCylinder";

const size = { width: 40, depth: 40 };

/** Settings the mesh and the exact body are both built with: name, width and length, the wall's height, settings. */
export const SHAPED_CASES: Array<[string, { width: number; depth: number }, number, ShapedCylinderFields]> = [
  ["plain", size, 10, {}],
  ["domed", size, 4, { shapedTop: 3 }],
  ["domed, the bottom follows", size, 4, { shapedTop: 3, shapedBottomMode: "follow" }],
  ["lens with rims", size, 6, { shapedTop: 5, shapedBottomMode: "mirror", shapedTopRim: 1.5, shapedBottomRim: 1 }],
  ["dished on both sides", size, 12, { shapedTop: -4, shapedBottomMode: "mirror", shapedTopRim: 3, shapedBottomRim: 3 }],
  ["dished too deep", size, 5, { shapedTop: -40, shapedBottom: -9, shapedTopRim: 1 }],
  ["dished deep, rims too large", size, 30, { shapedTop: -25, shapedTopRim: 17 }],
  ["dished bean", { width: 44, depth: 30 }, 13, { shapedSide: -80, shapedTop: -4, shapedBottom: 3, shapedTopRim: 2 }],
  ["dished bean ring", { width: 53, depth: 20 }, 27.87, { shapedSide: -74.4, shapedWidest: 42.4, shapedWall: 2.876, shapedTop: -9.904, shapedTopRim: 1.323 }],
  ["dished to the floor, large rim", size, 6, { shapedTop: -15, shapedTopRim: 15 }],
  ["dished to the floor on both sides", size, 10, { shapedTop: -10, shapedBottomMode: "mirror", shapedTopRim: 15, shapedBottomRim: 15 }],
  ["ring", size, 12, { shapedTop: 4, shapedBottomMode: "follow", shapedTopRim: 2, shapedBottomRim: 2, shapedWall: 6 }],
  ["thin ring, rims too large", size, 12, { shapedTop: 4, shapedTopRim: 20, shapedBottomRim: 20, shapedWall: 2 }],
  ["ring with a small opening", size, 12, { shapedTop: -4, shapedTopRim: 2, shapedBottomRim: 1, shapedWall: 19 }],
  ["oval", { width: 60, depth: 30 }, 8, { shapedTop: 4, shapedBottom: 1, shapedTopRim: 2, shapedBottomRim: 1 }],
  ["oval ring", { width: 60, depth: 30 }, 8, { shapedTop: 4, shapedTopRim: 1.5, shapedBottomRim: 1, shapedWall: 5 }],
  ["oval ring, thick wall", { width: 60, depth: 30 }, 8, { shapedTop: 4, shapedTopRim: 1.5, shapedBottomRim: 1, shapedWall: 12 }],
  ["flat back", { width: 60, depth: 30 }, 8, { shapedTop: 3, shapedSide: 0, shapedTopRim: 2, shapedBottomRim: 2 }],
  ["bean", { width: 100, depth: 40 }, 12, { shapedTop: 5, shapedBottomMode: "follow", shapedSide: -60, shapedWidest: 35, shapedFullness: 8, shapedTopRim: 3, shapedBottomRim: 3 }],
  ["bean ring", { width: 100, depth: 40 }, 20, { shapedTop: 2, shapedBottom: -2, shapedSide: -60, shapedWidest: 35, shapedFullness: 8, shapedTopRim: 1.5, shapedBottomRim: 0.5, shapedWall: 4 }],
  ["deepest bean", { width: 100, depth: 60 }, 20, { shapedTop: 6, shapedSide: -100, shapedWidest: 80, shapedFullness: 100, shapedTopRim: 5, shapedBottomRim: 5 }],
  ["full outline", { width: 50, depth: 50 }, 10, { shapedTop: 3, shapedFullness: 100, shapedTopRim: 3 }],
];
