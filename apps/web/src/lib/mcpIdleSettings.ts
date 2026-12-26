import { skadisDividerPlan } from "@/lib/skadisGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Settings an AI passes that change nothing where another setting they need is missing. Refusing them would break calls that
 * work today, so the answer says it instead; the tool descriptions name the condition too, but are not read at that moment.
 */

type Answer = { object?: { id?: unknown }; slide?: { stops?: unknown; stopBumps?: unknown }; note?: unknown } & Record<string, unknown>;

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
  if ((action === "create_shape" || action === "update_object") && params.skadisDividerInsert === true) {
    const shape = shapes.find((candidate) => candidate.id === object?.id);
    if (shape?.kind === "skadis" && !skadisDividerPlan(shape)) {
      return "skadisDividerInsert had no effect: the insert is made of the dividers of a Nordic Box (skadisPart bin with skadisDividersX or skadisDividersZ), and this one has none, or no room for them.";
    }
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
