/**
 * Small steps as commands of the command search, so each can go on a key of your own: turn the selection about X, Y or
 * Z, move it along an axis, turn or slide the view with the selection kept. Made for the dials of a control deck and
 * for macro keys: one press is one step, from wherever things stand now.
 */

import * as THREE from "three";
import { turnArrowVector } from "@/lib/geometryRotation";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import { viewArrowStep } from "@/lib/viewArrowKeys";

/** The axes as the interface names them: Y runs away from the viewer, Z up. */
export type StepAxis = "X" | "Y" | "Z";

export type SelectionStep =
  | { kind: "turn"; axis: StepAxis; degrees: number }
  | { kind: "move"; axis: StepAxis; sign: 1 | -1 };
export type ViewStep = { kind: "orbit" | "pan"; arrow: "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" };

export type StepCommand<T> = { id: string; step: T; /** What differs from its neighbours: "X +45°", "−Y", "←". */ sign: string; keywords: readonly string[] };

const AXES: readonly StepAxis[] = ["X", "Y", "Z"];
const TURN_STEPS = [1, 45] as const;
const SIGNS = [1, -1] as const;
const signMark = (sign: number) => (sign > 0 ? "+" : "−");
const signName = (sign: number) => (sign > 0 ? "plus" : "minus");

const TURN_KEYWORDS = ["rotate", "turn", "angle", "degree", "step", "dial", "drehen", "winkel", "grad", "schritt", "drehregler"];
const MOVE_KEYWORDS = ["move", "nudge", "shift", "step", "axis", "dial", "verschieben", "bewegen", "schieben", "schritt", "achse", "drehregler"];
const ORBIT_KEYWORDS = ["orbit", "rotate view", "camera", "step", "dial", "ansicht drehen", "kamera", "schritt", "drehregler"];
const PAN_KEYWORDS = ["pan", "slide", "move view", "camera", "step", "dial", "ansicht verschieben", "schwenken", "kamera", "schritt", "drehregler"];

export const SELECTION_STEP_COMMANDS: readonly StepCommand<SelectionStep>[] = [
  ...AXES.flatMap((axis) => TURN_STEPS.flatMap((size) => SIGNS.map((sign) => ({
    id: `step-turn-${axis.toLowerCase()}-${signName(sign)}-${size}`,
    step: { kind: "turn" as const, axis, degrees: sign * size },
    sign: `${axis} ${signMark(sign)}${size}°`,
    keywords: [...TURN_KEYWORDS, signName(sign)],
  })))),
  ...AXES.flatMap((axis) => SIGNS.map((sign) => ({
    id: `step-move-${axis.toLowerCase()}-${signName(sign)}`,
    step: { kind: "move" as const, axis, sign },
    sign: `${signMark(sign)}${axis}`,
    keywords: [...MOVE_KEYWORDS, signName(sign), ...(axis === "Z" ? (sign > 0 ? ["up", "raise", "hoch", "anheben"] : ["down", "lower", "runter", "absenken"]) : [])],
  }))),
];

const VIEW_ARROWS = [
  { arrow: "ArrowLeft", name: "left", mark: "←", keywords: ["left", "links"] },
  { arrow: "ArrowRight", name: "right", mark: "→", keywords: ["right", "rechts"] },
  { arrow: "ArrowUp", name: "up", mark: "↑", keywords: ["up", "hoch", "oben"] },
  { arrow: "ArrowDown", name: "down", mark: "↓", keywords: ["down", "runter", "unten"] },
] as const;

export const VIEW_STEP_COMMANDS: readonly StepCommand<ViewStep>[] = (["orbit", "pan"] as const).flatMap((kind) =>
  VIEW_ARROWS.map(({ arrow, name, mark, keywords }) => ({
    id: `step-view-${kind}-${name}`,
    step: { kind, arrow },
    sign: kind === "orbit" ? `${mark} 15°` : mark,
    keywords: [...(kind === "orbit" ? ORBIT_KEYWORDS : PAN_KEYWORDS), ...keywords],
  })));

/** The axis of the workplane a step goes along or turns about, counted as the panel counts: inside, z is the interface's Y the other way. */
export function stepAxisVector(axis: StepAxis, workplane: Pick<PlacementWorkplane, "xAxis" | "normal" | "zAxis">): THREE.Vector3 {
  const vector = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z);
  return turnArrowVector(axis === "X" ? "x" : axis === "Y" ? "z" : "y", {
    xAxis: vector(workplane.xAxis), yAxis: vector(workplane.normal), zAxis: vector(workplane.zAxis),
  });
}

/** One step of the view, the same as the arrow key makes with nothing selected. Whatever is selected stays selected. */
export function runViewStep({ kind, arrow }: ViewStep) {
  const step = viewArrowStep({ key: arrow, ctrlKey: kind === "pan", shiftKey: false, metaKey: false, altKey: false });
  if (step?.pan) window.layerlingPanView?.(...step.pan);
  else if (step?.orbit) window.layerlingOrbitView?.(...step.orbit);
}
