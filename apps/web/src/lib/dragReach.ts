/**
 * Wie weit ein mit der Maus gezogenes Teil kommt: eine Plattenbreite ueber den
 * Plattenrand hinaus (Discussion #80), und bei einem Entwurf, der groesser ist
 * als die Platte, eine Plattenbreite ueber alles hinaus, was im Entwurf liegt
 * (#673). Sonst blieb ein grosses Teil auf einer Seite stehen. Mit mehreren
 * Bauplatten zaehlt der Rand der letzten (Antigravity, Runde 27): sonst endete
 * der Zug vor Platte 3 an einer unsichtbaren Wand.
 *
 * Die Grenze liegt symmetrisch um die Plattenmitte, je Achse.
 */

import { platesExtentX, platesExtentZ, type PlateWorkspace } from "@/lib/buildPlates";

export type ReachBox = { minX: number; maxX: number; minZ: number; maxZ: number };

/** Wie weit ein gezogenes Teil ueber den Plattenrand hinaus darf, als Anteil der Plattengroesse je Seite. */
export const PLATE_DRAG_REACH = 1;

export function dragReach(plate: PlateWorkspace, boxes: readonly ReachBox[]) {
  const extentX = platesExtentX(plate);
  const extentZ = platesExtentZ(plate);
  let farX = Math.max(plate.width / 2, Math.abs(extentX.minX), Math.abs(extentX.maxX));
  let farZ = Math.max(plate.depth / 2, Math.abs(extentZ.minZ), Math.abs(extentZ.maxZ));
  boxes.forEach((box) => {
    farX = Math.max(farX, Math.abs(box.minX), Math.abs(box.maxX));
    farZ = Math.max(farZ, Math.abs(box.minZ), Math.abs(box.maxZ));
  });
  return {
    x: farX + plate.width * PLATE_DRAG_REACH,
    z: farZ + plate.depth * PLATE_DRAG_REACH,
  };
}
