import { settingKinds } from "@/lib/mcpShapeSettingTable.mjs";
import { shelfConnectorPlan } from "@/lib/shelfConnector";
import { skadisDividerPlan } from "@/lib/skadisGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Settings an AI passes that change nothing where another setting they need is missing, or where the setting belongs to
 * another shape kind. Refusing them would break calls that work today, so the answer says it instead; the tool
 * descriptions name the condition too, but are not read at that moment.
 */

type Answer = { object?: { id?: unknown; kind?: unknown }; slide?: { stops?: unknown; stopBumps?: unknown }; note?: unknown } & Record<string, unknown>;

const given = (value: unknown) => value !== undefined && value !== null;

/** One sentence for the answer to `action`, or null where every setting it was given did something. */
export function idleSettingNote(action: string, params: Record<string, unknown>, answer: unknown, shapes: readonly WorkplaneShape[]): string | null {
  if (!answer || typeof answer !== "object") return null;
  const { object, slide } = answer as Answer;
  if (action === "make_lid" && params.slideStops === true && !slide?.stops && !slide?.stopBumps) {
    return "slideStops had no effect: it needs a lid of type slide with clickBumps, on a box with dividers across the lid's way (or slideStopBumps one, which also stops the lid before it comes out of a box without dividers).";
  }
  if (action === "make_lid" && !slide?.stopBumps) {
    const idle = ["slideStopBumps", "slideStopHeight"].filter((name) => given(params[name]));
    if (idle.length) return `${idle.join(", ")} had no effect: they shape the bumps of slideStops, which this lid does not have.`;
  }
  if (action === "hollow_object" && params.dividerInsert !== true) {
    const idle = ["insertKnob", "insertKnobSize", "insertPlay"].filter((name) => given(params[name]));
    if (idle.length) return `${idle.join(", ")} had no effect: a loose insert is made only with dividerInsert: true.`;
  }
  if (action === "jigsaw_puzzle" && params.tray !== true && given(params.trayLines)) {
    return "trayLines had no effect: it draws the cuts into the tray's floor, which is only made with tray: true.";
  }
  if (action === "make_adapter") {
    const joinA = params.joinA === "plug" || params.joinA === "sleeve" ? params.joinA : "none";
    const joinB = params.joinB === "plug" || params.joinB === "sleeve" ? params.joinB : "none";
    const pushesOn = joinA !== "none" || joinB !== "none";
    const inside = params.inside === "wall" || params.inside === "openings" ? params.inside : "solid";
    const notes: string[] = [];
    if (!pushesOn) {
      const idle = ["joinDepth", "joinGap", "joinWall"].filter((name) => given(params[name]));
      if (idle.length) notes.push(`${idle.join(", ")} had no effect: they only apply when joinA or joinB is plug or sleeve.`);
    } else if (given(params.joinWall) && inside === "solid" && joinA !== "sleeve" && joinB !== "sleeve") {
      notes.push("joinWall had no effect: a solid plug has no wall of its own (it applies to a sleeve, or to a plug with a passage).");
    }
    if (joinA !== "none" && joinB !== "none" && typeof params.reach === "number" && params.reach > 0) {
      notes.push("reach had no effect: an end that pushes on begins at the body, not inside it.");
    }
    if (notes.length) return notes.join(" ");
  }
  if (action === "create_shape" || action === "update_object") {
    const notes: string[] = [];
    const shape = shapes.find((candidate) => candidate.id === object?.id);
    const kind = shape?.kind ?? (typeof object?.kind === "string" ? object.kind : undefined);
    if (kind) {
      const effectiveKind = kind === "ring" ? "tube" : kind;
      const wrongKind = Object.keys(params).filter((key) => (
        given(params[key])
        && Object.prototype.hasOwnProperty.call(settingKinds, key)
        && !settingKinds[key]!.includes(effectiveKind)
      ));
      if (wrongKind.length === 1) {
        const key = wrongKind[0]!;
        const owners = settingKinds[key]!;
        notes.push(
          owners.length <= 4
            ? `${key} had no effect: it belongs to ${owners.join(", ")}, not ${kind}.`
            : `${key} had no effect: it does not apply to ${kind}.`,
        );
      } else if (wrongKind.length > 1) {
        notes.push(`${wrongKind.join(", ")} had no effect: they do not apply to ${kind}.`);
      }
    }
    if (params.skadisDividerInsert === true && shape?.kind === "skadis" && !skadisDividerPlan(shape)) {
      notes.push("skadisDividerInsert had no effect: the insert is made of the dividers of a Nordic Box (skadisPart bin with skadisDividersX or skadisDividersZ), and this one has none, or no room for them.");
    }
    if (shape?.kind === "shelfConnector" && params.shelfConnectorCountersinkInside === true) {
      const plan = shelfConnectorPlan(shape);
      if (!((plan.type !== "corner3d" && plan.baseScrewsEnabled) || plan.sideScrewsEnabled)) {
        notes.push("shelfConnectorCountersinkInside had no effect: it needs screw holes (shelfConnectorBaseScrews or shelfConnectorSideScrews).");
      }
    }
    if (shape && (shape.kind === "gear" || shape.kind === "hirth" || shape.kind === "pulley" || shape.kind === "turningKnob")) {
      const form = shape.boreForm ?? "round";
      if (given(params.boreKeyWidth) && form !== "keyway") notes.push("boreKeyWidth had no effect: it only applies when boreForm is keyway.");
      if (given(params.boreTeeth) && form !== "spline") notes.push("boreTeeth had no effect: it only applies when boreForm is spline.");
      if (given(params.boreFlat) && form === "round") notes.push("boreFlat had no effect: it needs boreForm d, doubleD, spline or keyway.");
    }
    if (notes.length) return notes.join(" ");
  }
  return null;
}

/** The answer with that sentence as its `note`, behind a note it already has. */
export function withIdleSettingNote<T>(action: string, params: Record<string, unknown>, answer: T, shapes: readonly WorkplaneShape[]): T {
  const note = idleSettingNote(action, params, answer, shapes);
  if (!note) return answer;
  const said = (answer as Answer).note;
  return { ...answer, note: typeof said === "string" && said ? `${said} ${note}` : note };
}
