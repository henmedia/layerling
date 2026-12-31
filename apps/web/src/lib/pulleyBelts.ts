import type { PulleyGroove } from "@/types/layerling";

/*
 * The timing belts a pulley can be cut for besides GT2, whose groove of arcs is drawn in pulleyGeometry.ts:
 * HTD 3M, 5M and 8M with round teeth, T5 and AT5 with trapezoidal ones. A file of its own without three.js, as
 * the start page checks saved settings with it.
 *
 * A groove is described by its nominal measures: how deep it is below the outside circle, half the flat at its
 * bottom, the radius between that flat and the flank, the flank's angle to the groove's middle and the radius the
 * flank runs into the outside circle with.
 *
 * - HTD: the pulley groove of profile system H in ISO 13050, which changes a little with the number of teeth; the
 *   8M pulley's outside circle is a hair larger from 28 to 33 teeth. The outside diameters are those of the makers'
 *   tables (20 teeth 5M 30.69 mm, 28 teeth 8M 70.08 mm).
 * - T5: the normal gap, 3.32 mm wide at the outside circle, 1.95 mm deep, 50 degrees between the flanks. AT5: 2.7 mm
 *   wide at the bottom, 1.1 mm deep, 50 degrees. Their outside diameters are what the makers' tables give on average.
 */

export type ToothedPulleyGroove = Exclude<PulleyGroove, "v" | "round">;

type GrooveForm = {
  /** For pulleys of up to this many teeth. */
  upTo: number;
  depth: number;
  /** Half the flat at the bottom; the bottom radius' centre stands this far from the middle. */
  floorHalf: number;
  rootRadius: number;
  /** The flank's angle to the groove's middle, in degrees. */
  flank: number;
  tipRadius: number;
};

export type PulleyBeltSpec = {
  /** The belt's name as it is sold: the same in every language. */
  name: string;
  pitch: number;
  /** Pitch diameter less outside diameter. */
  drop: number;
  minTeeth: number;
  /** Null for GT2, whose groove has a form of its own. */
  forms: readonly GrooveForm[] | null;
  /** Added to the outside diameter from this number of teeth on, one value per tooth. */
  chordal?: { from: number; add: readonly number[] };
};

const DEG = Math.PI / 180;

/** The bottom radius' centre of a trapezoidal gap whose sharp corners at the bottom are `half` from the middle. */
function trapezoidFloor(half: number, rootRadius: number, flank: number) {
  return half - rootRadius * Math.tan((Math.PI / 4) - (flank * DEG) / 2);
}

const T5 = { depth: 1.95, rootRadius: 0.4, tipRadius: 0.6, flank: 25 };
const AT5 = { depth: 1.1, rootRadius: 0.4, tipRadius: 0.7, flank: 25 };

export const PULLEY_BELTS: Record<ToothedPulleyGroove, PulleyBeltSpec> = {
  gt2: { name: "GT2", pitch: 2, drop: 0.508, minTeeth: 10, forms: null },
  htd3: {
    name: "HTD 3M", pitch: 3, drop: 0.762, minTeeth: 10,
    forms: [
      { upTo: 13, depth: 1.19, floorHalf: 0.029, rootRadius: 0.991, flank: 15, tipRadius: 0.181 },
      { upTo: 25, depth: 1.179, floorHalf: 0.112, rootRadius: 0.889, flank: 9, tipRadius: 0.229 },
      { upTo: 80, depth: 1.219, floorHalf: 0.028, rootRadius: 0.927, flank: 8, tipRadius: 0.191 },
      { upTo: Infinity, depth: 1.234, floorHalf: 0.074, rootRadius: 0.925, flank: 4, tipRadius: 0.301 },
    ],
  },
  htd5: {
    name: "HTD 5M", pitch: 5, drop: 1.144, minTeeth: 12,
    forms: [
      { upTo: 16, depth: 1.989, floorHalf: 0.307, rootRadius: 1.265, flank: 10, tipRadius: 0.432 },
      { upTo: 25, depth: 2.009, floorHalf: 0.32, rootRadius: 1.27, flank: 6, tipRadius: 0.508 },
      { upTo: 80, depth: 2.052, floorHalf: 0.081, rootRadius: 1.438, flank: 2, tipRadius: 0.488 },
      { upTo: Infinity, depth: 2.056, floorHalf: 0.028, rootRadius: 1.552, flank: 5, tipRadius: 0.569 },
    ],
  },
  htd8: {
    name: "HTD 8M", pitch: 8, drop: 1.372, minTeeth: 22,
    forms: [
      { upTo: 27, depth: 3.295, floorHalf: 0, rootRadius: 2.675, flank: 11.3, tipRadius: 0.874 },
      { upTo: 89, depth: 3.604, floorHalf: 0, rootRadius: 2.629, flank: 7, tipRadius: 1.024 },
      { upTo: Infinity, depth: 3.63, floorHalf: 0, rootRadius: 2.639, flank: 6.6, tipRadius: 1.008 },
    ],
    chordal: { from: 28, add: [0.15, 0.15, 0.1, 0.08, 0.05, 0.03] },
  },
  // The width at the outside circle is the one between the flanks' sharp ends there; the flanks lean in from it.
  t5: {
    name: "T5", pitch: 5, drop: 0.85, minTeeth: 10,
    forms: [{ upTo: Infinity, ...T5, floorHalf: trapezoidFloor(3.32 / 2 - T5.depth * Math.tan(T5.flank * DEG), T5.rootRadius, T5.flank) }],
  },
  // Below 15 teeth the rounding of two neighbouring grooves would meet and leave no land between them.
  at5: {
    name: "AT5", pitch: 5, drop: 1.24, minTeeth: 15,
    forms: [{ upTo: Infinity, ...AT5, floorHalf: trapezoidFloor(2.7 / 2, AT5.rootRadius, AT5.flank) }],
  },
};

export const TOOTHED_PULLEY_GROOVES = ["gt2", "htd3", "htd5", "htd8", "t5", "at5"] as const satisfies readonly ToothedPulleyGroove[];

/** The belts after GT2 as choices in a list; their names are the same in every language. */
export const PULLEY_BELT_OPTIONS = TOOTHED_PULLEY_GROOVES.filter((groove) => groove !== "gt2").map((groove) => ({ value: groove, label: PULLEY_BELTS[groove].name }));

/** Whether the pulley has teeth for a timing belt, sized by their number, and not a groove turned round the axis. */
export function isToothedPulleyGroove(groove: PulleyGroove): groove is ToothedPulleyGroove {
  return groove !== "v" && groove !== "round";
}

/** The fewest teeth a groove kind takes; the other kinds keep a number of teeth without using it. */
export function minPulleyTeeth(groove: PulleyGroove) {
  return isToothedPulleyGroove(groove) ? PULLEY_BELTS[groove].minTeeth : PULLEY_BELTS.gt2.minTeeth;
}

export function pulleyBeltPitchDiameter(groove: ToothedPulleyGroove, teeth: number) {
  return (teeth * PULLEY_BELTS[groove].pitch) / Math.PI;
}

export function pulleyBeltOutsideDiameter(groove: ToothedPulleyGroove, teeth: number) {
  const { drop, chordal } = PULLEY_BELTS[groove];
  return pulleyBeltPitchDiameter(groove, teeth) - drop + (chordal?.add[teeth - chordal.from] ?? 0);
}

/** How much one tooth more adds to a pulley's diameter; a V or rope groove takes any size and counts as GT2. */
export function pulleySizeStep(shape: { pulleyGroove?: PulleyGroove }) {
  const groove = shape.pulleyGroove ?? "gt2";
  const belt = (PULLEY_BELTS as Partial<Record<PulleyGroove, PulleyBeltSpec>>)[groove] ?? PULLEY_BELTS.gt2;
  return belt.pitch / Math.PI + (belt.chordal ? Math.max(...belt.chordal.add) : 0);
}

export function pulleyGrooveForm(groove: Exclude<ToothedPulleyGroove, "gt2">, teeth: number): GrooveForm {
  const forms = PULLEY_BELTS[groove].forms as readonly GrooveForm[];
  return forms.find((form) => teeth <= form.upTo) ?? forms[forms.length - 1];
}
