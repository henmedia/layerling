import * as THREE from "three";
import { groupedShape, quaternionForShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { createLocalId } from "@/lib/localIds";
import { normalizePortClearance, PORT_SCREW_HOLE_GROUP_NAMES, portPresetFor, portScrewHoles } from "@/lib/portGeometry";
import { hasOwnShapeName, makeShapeFromAsset, toolbarShapeAssets, withNameOf, withNewName } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function portPresetOf(shape: WorkplaneShape) {
  const clearance = normalizePortClearance(shape.portClearance);
  return { preset: portPresetFor(shapeWidth(shape), shape.height, shape.cornerFillet, shape.portProfile, clearance), clearance };
}

/** The screw holes the port opening's socket has (a D-Sub's two, a Toslink's one), or null for an opening without them. */
export function screwHolesOfPort(shape: WorkplaneShape | null | undefined) {
  if (!shape || shape.kind !== "port") return null;
  const { preset, clearance } = portPresetOf(shape);
  return portScrewHoles(preset, clearance);
}

/**
 * The socket's screw holes by its opening, as holes of their own: round openings as deep as it,
 * turned as it is - a D-Sub's two at its middle height, half the spacing to either side along its
 * width, a Toslink's one in the middle of its width, above its middle - wherever and however the
 * opening stands.
 */
export function portScrewHoleShapes(port: WorkplaneShape): WorkplaneShape[] {
  const holes = screwHolesOfPort(port);
  if (!holes) return [];
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "port")!;
  const turn = quaternionForShape(port);
  const middle = new THREE.Vector3(port.x, (port.elevation ?? 0) + port.height / 2, port.z);
  const depth = shapeDepth(port);
  const above = holes.above !== undefined ? (port.mirrorY ? -holes.above : holes.above) : undefined;
  const places: Array<[number, number]> = above !== undefined ? [[0, above]] : [[-holes.spacing / 2, 0], [holes.spacing / 2, 0]];
  return places.map(([across, up]) => {
    const centre = new THREE.Vector3(across, up, 0).applyQuaternion(turn).add(middle);
    const shape = makeShapeFromAsset(asset, { x: centre.x, z: centre.z, elevation: centre.y - holes.diameter / 2 }, {
      width: holes.diameter,
      depth,
      height: holes.diameter,
      cornerFillet: holes.diameter / 2,
      portProfile: "rounded",
    });
    return canonicalizeShape({
      ...shape,
      id: createLocalId("screw-hole"),
      hole: true,
      color: port.color,
      rotation: port.rotation,
      rotationX: port.rotationX,
      rotationZ: port.rotationZ,
    });
  });
}

/** The settings of an opening: a formula the group holds under one of these names meant the group's own measure. */
const PORT_SETTING_FIELDS = new Set(["width", "height", "length", "depth", "portCorner", "portClearance"]);

function nonPortFormulas(formulas: WorkplaneShape["formulas"]) {
  const kept = Object.entries(formulas ?? {}).filter(([field]) => !PORT_SETTING_FIELDS.has(field));
  return kept.length ? Object.fromEntries(kept) : undefined;
}

/**
 * The opening and its screw holes as one group (all holes, so the group is a hole), named after
 * the socket (keeping a custom name and non-setting formulas given on the opening): moved and turned
 * as one, and grouped with a wall it cuts the opening and its holes.
 * Null for an opening whose socket has no screw holes.
 */
export function portWithScrewHolesGroup(port: WorkplaneShape): WorkplaneShape | null {
  const holes = portScrewHoleShapes(port);
  if (!holes.length) return null;
  const { preset } = portPresetOf(port);
  // Grouped as shown: a hidden opening stays hidden as the group, not as a part of it.
  const group = groupedShape([{ ...port, hole: true, hidden: false }, ...holes.map((hole) => ({ ...hole, hidden: false }))]);
  if (!group) return null;
  const defaultName = (preset && PORT_SCREW_HOLE_GROUP_NAMES[preset]) ?? "D-Sub 9";
  const customName = hasOwnShapeName(port) && !Object.values(PORT_SCREW_HOLE_GROUP_NAMES).includes(port.name);
  const formulas = nonPortFormulas(port.formulas);
  return canonicalizeShape({ ...(customName ? withNameOf(port, group) : withNewName(group, defaultName)), hidden: port.hidden, ...(formulas ? { formulas } : {}) });
}

/**
 * The opening inside a socket's group with its screw holes (a D-Sub 9 or a Toslink as the socket list
 * makes it), where it stands: its panel shows the opening's settings, so the socket can be changed as
 * on any other opening. Null for anything else - a group changed so that its parts no longer are the
 * socket's opening and its holes, a locked one, one made solid, or a bundle.
 */
export function portOfScrewHoleGroup(group: WorkplaneShape | null | undefined): WorkplaneShape | null {
  // An opening and its one or two screw holes: two or three parts, nothing else.
  const count = group?.groupedShapes?.length ?? 0;
  if (!group || count < 2 || count > 3 || group.locked || !group.hole || (group.groupOperation ?? "group") !== "group") return null;
  // Opened as if shown: a hidden group hands its flag to every part, and the new group would keep the opening hidden.
  const parts = restoreGroupedChildren(group.hidden ? { ...group, hidden: false } : group);
  const [port, ...rest] = parts;
  if (!port || port.kind !== "port" || !port.hole || rest.some((part) => part.kind !== "port" || !part.hole)) return null;
  const holes = portScrewHoleShapes(port);
  if (!holes.length || holes.length !== rest.length) return null;
  const close = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  const matches = holes.every((hole) => rest.some((part) => close(part.x, hole.x) && close(part.z, hole.z) && close(part.elevation ?? 0, hole.elevation ?? 0) && close(part.width ?? part.size, hole.width ?? hole.size) && close(part.height, hole.height)));
  return matches ? port : null;
}

/**
 * The opening of a socket's group changed in its panel: as a group again with the new socket's screw
 * holes, or the opening alone when the socket has none (or its size was changed by hand). It stays the
 * same object (its id), so the selection and a slider being dragged stay on it; its colour, its being
 * hidden, its other formulas and a name given by hand stay too.
 */
export function changedPortOfScrewHoleGroup(group: WorkplaneShape, patch: Partial<WorkplaneShape>): WorkplaneShape | null {
  const port = portOfScrewHoleGroup(group);
  if (!port) return null;
  const next = canonicalizeShape({ ...port, ...patch, hole: true });
  const regrouped = portWithScrewHolesGroup(next);
  const oldPreset = portPresetOf(port).preset;
  const nextPreset = portPresetOf(next).preset;
  const named = group.name !== (oldPreset ? PORT_SCREW_HOLE_GROUP_NAMES[oldPreset] : undefined);
  const defaultNextName = (nextPreset && PORT_SCREW_HOLE_GROUP_NAMES[nextPreset]) ?? "D-Sub 9";
  // The opening alone keeps the name it has, and what says where that comes from.
  const made = regrouped ? withNewName(regrouped, defaultNextName) : next;
  return canonicalizeShape({
    ...(named ? withNameOf(group, made) : made),
    id: group.id,
    color: group.color,
    hidden: group.hidden,
    formulas: nonPortFormulas(group.formulas),
  });
}
