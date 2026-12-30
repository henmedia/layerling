import type { LatticeTowerFields } from "@/lib/latticeTower";

/** Every part of the tower on both plans, with every bracing, thin and thick, with and without pins: for the mesh's and the exact body's tests alike. */
export const LATTICE_TOWER_CASES: [string, LatticeTowerFields][] = [
  ["the section it starts with", {}],
  ["a square section with crossed braces", { towerPlan: "square", towerBracing: "cross" }],
  ["a triangular section with crossed braces", { towerBracing: "cross", towerHeight: 60 }],
  ["a zigzag section without pins", { towerBracing: "zigzag", towerPin: 0 }],
  ["a square zigzag section", { towerPlan: "square", towerBracing: "zigzag", towerFace: 45, towerLeg: 6, towerPin: 3 }],
  ["a short section with room for one ring only", { towerHeight: 10, towerEnd: 5, towerPin: 0 }],
  ["a section with long bare legs for a foundation", { towerHeight: 70, towerEnd: 20 }],
  ["a section with braces as thick as its legs", { towerLeg: 4, towerBrace: 9 }],
  ["a small model's section", { towerFace: 8, towerLeg: 1.2, towerBrace: 0.8, towerHeight: 40, towerBay: 8, towerEnd: 1, towerPin: 0 }],
  ["the top section", { towerPart: "top", towerHeight: 60 }],
  ["a square top section", { towerPart: "top", towerPlan: "square", towerBracing: "cross", towerHeight: 40, towerPipe: 10 }],
  ["a flat top section with a short sleeve", { towerPart: "top", towerHeight: 40, towerTaper: 6, towerPipeLength: 2 }],
  ["a top section leaning steeply", { towerPart: "top", towerHeight: 40, towerTaper: 7 }],
  ["a top section leaning at half a right angle", { towerPart: "top", towerHeight: 40, towerTaper: 10, towerPipeLength: 4 }],
  ["a square top section leaning at half a right angle", { towerPart: "top", towerPlan: "square", towerHeight: 40, towerTaper: 12 }],
  ["a top section with a pipe too wide for it", { towerPart: "top", towerHeight: 40, towerPipe: 60 }],
  ["the base plate", { towerPart: "basePlate" }],
  ["a square base plate without bolts and pins", { towerPart: "basePlate", towerPlan: "square", towerBolt: 0, towerPin: 0 }],
  ["the top plate", { towerPart: "topPlate" }],
  ["a thick square top plate", { towerPart: "topPlate", towerPlan: "square", towerPlate: 10, towerPipe: 12 }],
  ["a top plate with no edge beyond its legs", { towerPart: "topPlate", towerMargin: 0 }],
];
