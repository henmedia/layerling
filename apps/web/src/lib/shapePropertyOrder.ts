/**
 * The order of a shape's settings in the panel (Discussion #2753): the plain shapes start with their size - length,
 * width and height, or diameter and height where they are round - and what shapes them further (sides, radii, angles,
 * quality) comes after it, in the order it was. Parts made to a norm or a size of their own (threads, gears, screw
 * holes, Gridfinity) keep their own order.
 */
const SIZE_FIRST_KINDS: ReadonlySet<string> = new Set([
  "box", "roundedBox", "cylinder", "shapedCylinder", "ellipse", "polygon", "slot", "cone", "curvedCone", "pyramid", "trapezohedron", "wedge",
  "sphere", "halfSphere", "paraboloid", "torus", "roundRoof", "tube", "ring", "star", "heart", "sector", "crescent", "head",
]);

/** A washer's M size stays on top: choosing it is what a washer is for, and it sets the sizes below it. */
const FIRST: readonly string[] = ["washerSize", "diameter", "outerDiameter", "starOuterSize", "length", "width", "height"];

export function sizesFirst<T extends { id: string }>(kind: string, properties: T[]): T[] {
  if (!SIZE_FIRST_KINDS.has(kind)) return properties;
  const first = FIRST.flatMap((id) => properties.filter((property) => property.id === id));
  return [...first, ...properties.filter((property) => !FIRST.includes(property.id))];
}
