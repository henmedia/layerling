import * as THREE from "three";

/**
 * A colour given by its CSS name ("red") as "#rrggbb"; anything else comes back as it is. The view draws a name as it
 * stands, but the colour field and the files written take only numbers: there a red body came out in the default blue.
 */
export function colorWithoutName(value: string) {
  const name = value.trim().toLowerCase();
  const names = THREE.Color.NAMES as Record<string, number>;
  return Object.hasOwn(names, name) ? `#${names[name].toString(16).padStart(6, "0")}` : value;
}
