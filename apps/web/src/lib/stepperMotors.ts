import type { StepperMotorSettings, StepperMotorType } from "@/types/layerling";

export type { StepperMotorSettings, StepperMotorType };

/**
 * The stepper motors the Stepper motor shape knows, true to size, to build a mount or a case around.
 * Every measure is in mm, in the motor's own frame: x across and y back from the shaft's axis (0, 0), the
 * connector at the front (-y), heights up from the rear cap; the shaft points up.
 *
 * NEMA 17, LDO Motors' drawings (42STH20-1004AS1, 42STH38-1684AC sold as 42STH40, 42STH48-2004AC, 42STH60-2004MAC):
 * 42.3 square at most, four M3 holes 31 apart, the pilot Ø22 x 2, the shaft Ø5 with a flat to 4.5, the PH-06AWJ
 * connector 16 wide and 5 out of the side at the rear cap. The 34 is a drawing that gives 34/40/48/60 in one.
 * Not dimensioned there and measured off each motor's own drawing, against its 42.3: the corners, the caps and the
 * connector's place along the motor, which differs from one to the next. The 34's drawing gives 10 from the rear to the
 * connector's far side. Out of the side the 60's is drawn 6.7; the 40's too, but with 5 written on it, which counts.
 * The 20 has no connector: its four wires leave the rear cap.
 */
export type StepperMotorSpec = {
  type: StepperMotorType;
  /** The square body, and its length without pilot and shaft. */
  width: number;
  length: number;
  /** The corners cut off: the leg of the chamfer. It touches the real, slightly round corner, so no motor is larger. */
  corner: number;
  frontCap: number;
  rearCap: number;
  pilot: number;
  pilotHeight: number;
  shaft: number;
  /** From the mounting face to the shaft's end, as the drawings give it. */
  shaftLength: number;
  /** The width across the shaft's flat, and how long the flat is from the end. */
  shaftFlat: number;
  shaftFlatLength: number;
  holeSpacing: number;
  /** The thread's Ø drawn on the face, and the hole a screw passes through a wall by. */
  thread: number;
  screwHole: number;
  outlet:
    | { kind: "socket"; width: number; tabWidth: number; tabDepth: number; tabHeight: number; depth: number; bottom: number; top: number; pins: number; pitch: number }
    | { kind: "cable"; width: number; depth: number; bottom: number; top: number };
};

/** The PH-06AWJ socket: from where to where up from the rear, its bracket below it, and how far out of the side. */
const socket = (bottom: number, top: number, depth = 5) => ({ kind: "socket", width: 14, tabWidth: 16, tabDepth: 4.3, tabHeight: bottom, depth, bottom, top, pins: 6, pitch: 2 }) as const;
/** Four UL1007 AWG24 wires side by side, 1.6 each. */
const CABLE = { kind: "cable", width: 6.4, depth: 5, bottom: 3.6, top: 5.2 } as const;

function nema17(type: StepperMotorType, length: number, frontCap: number, rearCap: number, shaftLength: number, shaftFlatLength: number, outlet: StepperMotorSpec["outlet"]): StepperMotorSpec {
  return {
    type, width: 42.3, length, corner: 4.1, frontCap, rearCap,
    pilot: 22, pilotHeight: 2,
    shaft: 5, shaftLength, shaftFlat: 4.5, shaftFlatLength,
    holeSpacing: 31, thread: 3, screwHole: 3.4,
    outlet,
  };
}

export const STEPPER_MOTORS: Record<StepperMotorType, StepperMotorSpec> = {
  nema17x20: nema17("nema17x20", 20, 7.5, 6.5, 20, 16.5, CABLE),
  nema17x34: nema17("nema17x34", 34, 8, 9.2, 22, 18, socket(4.25, 10)),
  nema17x40: nema17("nema17x40", 40, 10.8, 12.4, 22, 19, socket(4.1, 9.9)),
  nema17x48: nema17("nema17x48", 48, 10.8, 12.4, 22, 19, socket(3.3, 9)),
  nema17x60: nema17("nema17x60", 60, 9.8, 11.4, 25, 20, socket(4.65, 10.4, 6.7)),
};

export const STEPPER_MOTOR_ORDER: StepperMotorType[] = ["nema17x20", "nema17x34", "nema17x40", "nema17x48", "nema17x60"];
export const DEFAULT_STEPPER_MOTOR: StepperMotorType = "nema17x40";

export const STEPPER_MOTOR_LABEL_KEYS = {
  nema17x20: "stepperMotor.type.nema17x20",
  nema17x34: "stepperMotor.type.nema17x34",
  nema17x40: "stepperMotor.type.nema17x40",
  nema17x48: "stepperMotor.type.nema17x48",
  nema17x60: "stepperMotor.type.nema17x60",
} as const satisfies Record<StepperMotorType, string>;

/** The names the motors are stored under. */
export const STEPPER_MOTOR_NAMES = {
  nema17x20: "NEMA 17 motor, 20 mm",
  nema17x34: "NEMA 17 motor, 34 mm",
  nema17x40: "NEMA 17 motor, 40 mm",
  nema17x48: "NEMA 17 motor, 48 mm",
  nema17x60: "NEMA 17 motor, 60 mm",
} as const satisfies Record<StepperMotorType, string>;

export const MAX_STEPPER_CLEARANCE = 2;
export const MAX_STEPPER_CONNECTOR_CLEARANCE = 5;
export const MAX_STEPPER_REACH = 50;
export const MIN_STEPPER_SHAFT = 5;
export const MAX_STEPPER_SHAFT = 100;

export const STEPPER_REACH_KEYS = ["pilotReach", "screwReach", "connectorReach"] as const;

const round3 = (value: number) => Math.round(value * 1000) / 1000;

function length(value: unknown, max: number, min = 0) {
  return typeof value === "number" && Number.isFinite(value) ? round3(Math.min(max, Math.max(min, value))) : min;
}

/** A motor's settings made safe: a known motor, everything in range; what is 0, or the motor's own shaft, is left out. */
export function normalizeStepperMotorSettings(input: unknown): StepperMotorSettings | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<Record<keyof StepperMotorSettings, unknown>>;
  if (typeof raw.motor !== "string" || !STEPPER_MOTOR_ORDER.includes(raw.motor as StepperMotorType)) return null;
  const motor = raw.motor as StepperMotorType;
  const settings: StepperMotorSettings = { motor, clearance: length(raw.clearance, MAX_STEPPER_CLEARANCE) };
  if (typeof raw.shaftLength === "number" && Number.isFinite(raw.shaftLength)) {
    const shaft = length(raw.shaftLength, MAX_STEPPER_SHAFT, MIN_STEPPER_SHAFT);
    if (shaft !== STEPPER_MOTORS[motor].shaftLength) settings.shaftLength = shaft;
  }
  for (const key of STEPPER_REACH_KEYS) {
    const reach = length(raw[key], MAX_STEPPER_REACH);
    if (reach > 0) settings[key] = reach;
  }
  const connector = length(raw.connectorClearance, MAX_STEPPER_CONNECTOR_CLEARANCE);
  if (connector > 0) settings.connectorClearance = connector;
  return settings;
}

/** How thin the drawn holes and the socket's opening are, on the face they are drawn on. */
export const STEPPER_MARK_DEPTH = 0.05;

export type StepperSolidRole = "cap" | "core" | "metal" | "opening" | "socket" | "cable" | "pin" | "reach";

/**
 * One body of the motor, in its frame. A box fills its footprint, a cylinder stands in it, an octagon is the box
 * with its corners cut by `corner`, and a D shaft a cylinder with a flat `flat` wide across towards the back.
 */
export type StepperSolid = {
  name: string;
  role: StepperSolidRole;
  form: "box" | "cylinder" | "octagon" | "dshaft";
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  bottom: number;
  top: number;
  corner?: number;
  flat?: number;
};

const cylinder = (name: string, role: StepperSolidRole, x: number, y: number, diameter: number, bottom: number, top: number): StepperSolid => ({
  name, role, form: "cylinder", x0: x - diameter / 2, x1: x + diameter / 2, y0: y - diameter / 2, y1: y + diameter / 2, bottom, top,
});

/**
 * Every body the motor is made of, touching but never overlapping. The clearance makes room at the sides and the
 * rear, round the pilot and the shaft; the mounting face stays where it is, so a motor cut out of a part still lies
 * against the wall it is screwed to. With clearance the shaft is round: a D hole would hold it. The pilot and the
 * screw holes reach up through that wall, the connector out through the one in front of it, with a clearance of its own.
 */
export function stepperMotorSolids(input: StepperMotorSettings): StepperSolid[] {
  const settings = normalizeStepperMotorSettings(input) ?? { motor: DEFAULT_STEPPER_MOTOR, clearance: 0 };
  const spec = STEPPER_MOTORS[settings.motor];
  const c = settings.clearance;
  const face = spec.length;
  const half = spec.width / 2;
  const slab = (name: string, role: StepperSolidRole, bottom: number, top: number): StepperSolid => ({
    // The cut corners move out by the clearance too, square to themselves.
    name, role, form: "octagon", x0: -half - c, x1: half + c, y0: -half - c, y1: half + c, bottom, top, corner: spec.corner + c * (2 - Math.SQRT2),
  });
  const solids: StepperSolid[] = [
    slab("Rear cap", "cap", -c, spec.rearCap),
    slab("Motor body", "core", spec.rearCap, face - spec.frontCap),
    slab("Front cap", "cap", face - spec.frontCap, face),
  ];

  const pilotTop = face + spec.pilotHeight + c;
  const pilot = spec.pilot + 2 * c;
  solids.push(cylinder("Pilot", "metal", 0, 0, pilot, face, pilotTop));
  const reach = settings.pilotReach ?? 0;
  if (reach > 0) solids.push(cylinder("Pilot opening", "reach", 0, 0, pilot, pilotTop, pilotTop + reach));

  // The shaft from where the pilot, or its opening, ends: nothing inside another body.
  const from = pilotTop + reach;
  const end = face + (settings.shaftLength ?? spec.shaftLength) + c;
  if (end - from > 0.01) {
    if (c > 0) solids.push(cylinder("Shaft", "metal", 0, 0, spec.shaft + 2 * c, from, end));
    else {
      const flatFrom = Math.max(from, end - spec.shaftFlatLength);
      if (flatFrom - from > 0.01) solids.push(cylinder("Shaft base", "metal", 0, 0, spec.shaft, from, flatFrom));
      solids.push({ ...cylinder("Shaft", "metal", 0, 0, spec.shaft, flatFrom - from > 0.01 ? flatFrom : from, end), form: "dshaft", flat: spec.shaftFlat });
    }
  }

  const screws = settings.screwReach ?? 0;
  const at = spec.holeSpacing / 2;
  [[-at, -at], [at, -at], [-at, at], [at, at]].forEach(([x, y], index) => {
    solids.push(screws > 0
      ? cylinder(`Screw hole ${index + 1}`, "reach", x, y, spec.screwHole, face, face + screws)
      : cylinder(`Screw hole ${index + 1}`, "opening", x, y, spec.thread, face, face + STEPPER_MARK_DEPTH));
  });

  const outlet = spec.outlet;
  const k = settings.connectorClearance ?? 0;
  const side = -half - c;
  const box = (name: string, role: StepperSolidRole, width: number, y0: number, y1: number, bottom: number, top: number, x = 0): StepperSolid => ({
    name, role, form: "box", x0: x - width / 2, x1: x + width / 2, y0, y1, bottom, top,
  });
  // Its outer end: where it is on the motor, however much room the body gets.
  const outer = Math.min(-half - outlet.depth, side - 0.01);
  if (outlet.kind === "socket") {
    solids.push(box("Connector bracket", "cap", outlet.tabWidth + 2 * k, Math.min(Math.max(-half - outlet.tabDepth - k, outer), side - 0.01), side, -c, outlet.tabHeight - k));
    solids.push(box("Connector", "socket", outlet.width + 2 * k, outer, side, outlet.bottom - k, outlet.top + k));
  } else {
    solids.push(box("Cable", "cable", outlet.width + 2 * k, outer, side, outlet.bottom - k, outlet.top + k));
  }
  const out = settings.connectorReach ?? 0;
  if (out > 0) {
    solids.push(box("Connector opening", "reach", outlet.width + 2 * k, outer - out, outer, outlet.bottom - k, outlet.top + k));
  } else if (outlet.kind === "socket" && k === 0) {
    const wall = 0.9;
    solids.push(box("Connector mouth", "opening", outlet.width - 2 * wall, outer - STEPPER_MARK_DEPTH, outer, outlet.bottom + wall, outlet.top - wall));
    const middle = (outlet.bottom + outlet.top) / 2;
    for (let pin = 0; pin < outlet.pins; pin += 1) {
      const x = (pin - (outlet.pins - 1) / 2) * outlet.pitch;
      solids.push(box(`Pin ${pin + 1}`, "pin", 0.5, outer - 2 * STEPPER_MARK_DEPTH, outer - STEPPER_MARK_DEPTH, middle - 0.25, middle + 0.25, x));
    }
  }
  // A clearance that eats the bracket up leaves a sliver: the connector takes its place then.
  return solids.filter((solid) => solid.top - solid.bottom > 0.01);
}

/** The box round every body of the motor, in its frame. */
export function stepperSolidsExtent(solids: readonly StepperSolid[]) {
  return {
    minX: Math.min(...solids.map((solid) => solid.x0)),
    maxX: Math.max(...solids.map((solid) => solid.x1)),
    minY: Math.min(...solids.map((solid) => solid.y0)),
    maxY: Math.max(...solids.map((solid) => solid.y1)),
    bottom: Math.min(...solids.map((solid) => solid.bottom)),
    top: Math.max(...solids.map((solid) => solid.top)),
  };
}
