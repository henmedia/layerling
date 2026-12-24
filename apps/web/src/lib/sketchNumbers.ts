import type { SketchProfile } from "@/types/layerling";

/** A design file with a body past this size, in mm, is refused on opening (lylProject.ts): no sketch is drawn that far. */
const FARTHEST = 1e9;

/** Whether every point, handle and picture of a sketch lies somewhere a design can hold: a number typed past every measure gives NaN, infinity or 1e300. */
export function sketchNumbersUsable(profile: SketchProfile): boolean {
  // Asked as "within", so that NaN is out too.
  const within = (value: number) => Math.abs(value) <= FARTHEST;
  const lies = (at?: { x: number; z: number }) => !at || (within(at.x) && within(at.z));
  return profile.points.every((point) => lies(point) && lies(point.handleIn) && lies(point.handleOut))
    && (profile.images ?? []).every((image) => lies(image) && within(image.width) && within(image.depth));
}
