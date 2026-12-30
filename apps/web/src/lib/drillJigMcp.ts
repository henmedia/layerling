import {
  DRILL_JIG_LIMITS,
  DRILL_USES,
  drillJigWithSize,
  drillSizes,
  JIG_SIDES,
  JIG_STOPS,
  jigGuideDiameter,
  MAX_JIG_SIZE,
  normalizeDrillJig,
  DEFAULT_DRILL_JIG,
  type DrillJigSettings,
  type DrillUse,
  type JigPlan,
  type JigProblem,
  type JigSide,
} from "@/lib/drillJig";
import { SPOT_CORNERS, type SpotCorner } from "@/lib/threadInsertGeometry";

/* The drilling jig over the AI bridge (Discussion #3241): what `drilling_jig` was given as the window's settings, and what it answers. */

type Given = Record<string, unknown>;

/** The jig's settings from a command, whether it is made for the holes the face has (true: the size there is most of, or their diameter), and whether it only asks. */
export function readMcpDrillJig(params: Given): { settings: DrillJigSettings; holes: true | number | null; dryRun: boolean } {
  const has = (name: string) => params[name] !== undefined && params[name] !== null;
  const fail = (name: string, what: string): never => { throw new Error(`drilling_jig ${name} must be ${what}`); };
  const number = (name: string, field: keyof typeof DRILL_JIG_LIMITS): number | undefined => {
    if (!has(name)) return undefined;
    const { min, max } = DRILL_JIG_LIMITS[field];
    const value = params[name];
    return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : fail(name, `a number from ${min} to ${max}`);
  };
  const choice = <T extends string>(name: string, among: readonly T[]): T | undefined => {
    if (!has(name)) return undefined;
    return among.includes(params[name] as T) ? params[name] as T : fail(name, `one of ${among.join(", ")}`);
  };
  const flag = (name: string): boolean | undefined => (!has(name) ? undefined : typeof params[name] === "boolean" ? params[name] as boolean : fail(name, "true or false"));

  const drill = number("drill", "drill");
  const use: DrillUse = choice("drillFor", DRILL_USES) ?? (drill !== undefined ? "own" : has("size") || !has("drillFor") ? "clear" : "own");
  const sizes = drillSizes(use);
  if (has("size") && !sizes.some((size) => size.name === params.size)) {
    fail("size", sizes.length ? `one of ${sizes.map((size) => size.name).join(", ")} for drillFor ${use}` : "left out with a drill of your own");
  }
  if (use === "own" && drill === undefined) fail("drill", "given with drillFor own, in mm");
  let settings = drillJigWithSize(DEFAULT_DRILL_JIG, use, has("size") ? String(params.size) : undefined);
  if (drill !== undefined) settings = { ...settings, drill };

  const bushing = has("bushing") && typeof params.bushing !== "boolean" ? number("bushing", "bushingDiameter") : undefined;
  const screws = has("screwHoles") && typeof params.screwHoles !== "boolean" ? number("screwHoles", "screwDiameter") : undefined;
  const side = choice<JigSide>("side", JIG_SIDES);
  const corner = choice<SpotCorner>("corner", SPOT_CORNERS);
  const stop = choice("stop", JIG_STOPS) ?? (corner ? "two" : side ? "one" : undefined);
  if (corner && stop !== "two") fail("corner", "left out unless stop is two");
  if (side && stop !== "one") fail("side", "left out unless stop is one");
  const holes = !has("holes") || params.holes === false ? null : params.holes === true ? true : typeof params.holes === "number" && params.holes > 0 ? params.holes : fail("holes", "true, or the diameter of the holes in mm");
  return {
    settings: normalizeDrillJig({
      ...settings,
      play: number("play", "play") ?? settings.play,
      bushing: bushing !== undefined || params.bushing === true,
      bushingDiameter: bushing ?? null,
      thickness: number("thickness", "thickness") ?? settings.thickness,
      border: number("border", "border") ?? settings.border,
      stop: stop ?? null,
      oneSide: side ?? null,
      sideAcross: corner ? (corner.endsWith("Left") ? "left" : "right") : null,
      sideUp: corner ? (corner.startsWith("top") ? "top" : "bottom") : null,
      stopDepth: number("stopDepth", "stopDepth") ?? settings.stopDepth,
      marks: flag("marks") ?? settings.marks,
      label: flag("label") ?? settings.label,
      screws: screws !== undefined || params.screwHoles === true,
      screwDiameter: screws ?? settings.screwDiameter,
    }),
    holes,
    dryRun: flag("dryRun") ?? false,
  };
}

export const MCP_JIG_PROBLEMS: Record<JigProblem, string> = {
  noSpots: "there are no holes to guide",
  close: "the guide holes would run into each other: set the holes further apart, or leave the bushings out",
  tooSteep: "no jig fits this wall: it is too narrow for the drill, or it is the inside of a bore",
  tooLarge: `the jig would be larger than ${MAX_JIG_SIZE} mm: stops nearer to the holes, or stop none`,
};

const round = (value: number) => Number(value.toFixed(3)) + 0;

export function mcpDrillJigReport(
  plan: JigPlan,
  settings: DrillJigSettings,
  places: readonly { origin: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } }[],
  holesInFace: readonly { diameter: number; holes: readonly unknown[] }[],
) {
  return {
    form: plan.form,
    size: plan.size,
    drill: settings.drill,
    guideDiameter: round(jigGuideDiameter(settings)),
    stop: plan.stop,
    ...(plan.sides.length ? { sides: plan.sides } : {}),
    offeredStops: plan.offered.stops,
    guides: places.map(({ origin, normal }) => ({ point: [round(origin.x), round(origin.y), round(origin.z)], normal: [round(normal.x), round(normal.y), round(normal.z)] })),
    ...(holesInFace.length ? { holesInFace: holesInFace.map((size) => ({ diameter: size.diameter, count: size.holes.length })) } : {}),
    printedUpsideDown: plan.turnOver,
    ...(plan.noLabel ? { note: "no room for the lettering" } : {}),
    ...(plan.noScrews ? { screwNote: "no room for screw holes" } : {}),
  };
}
