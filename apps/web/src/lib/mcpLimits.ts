import { mcpReadNumeric } from "@/lib/layerlingMcpProtocol";

/*
 * What an assistant asked for and what a tool made of it. A number out of range is brought to the limit, as in the
 * panels, and the answer says so (with the note of mcpIdleSettings.ts); what cannot be meant at all is refused.
 */

const asNumber = (value: unknown) => mcpReadNumeric(value, true);
const shown = (value: number) => String(Number(value.toPrecision(12)));

/** One sentence naming every number of `asked` that was not used as it was given, or null. `used` holds what was. */
export function mcpLimitNote(asked: Record<string, unknown>, used: Record<string, unknown>): string | null {
  const changed = Object.entries(used).flatMap(([key, value]) => {
    const wanted = asNumber(asked[key]);
    if (wanted === null || typeof value !== "number" || !Number.isFinite(value)) return [];
    return Math.abs(wanted - value) <= 1e-6 * Math.max(1, Math.abs(wanted)) ? [] : [`${key} ${shown(wanted)} became ${shown(value)}`];
  });
  return changed.length ? `Not every number could be used as given: ${changed.join(", ")}.` : null;
}

/** The answer with these notes behind a note it already has. */
export function withMcpNotes<T extends object>(answer: T, ...notes: (string | null | undefined)[]): T {
  const said = (answer as { note?: unknown }).note;
  const all = [typeof said === "string" ? said : null, ...notes].filter(Boolean);
  return all.length ? { ...answer, note: all.join(" ") } : answer;
}

/** The answer with what was brought to a limit named in its `note`. */
export function withMcpLimitNote<T extends object>(answer: T, asked: Record<string, unknown>, used: Record<string, unknown>): T {
  return withMcpNotes(answer, mcpLimitNote(asked, used));
}

/** The parameters with "true" and "false" given as text read as they are meant; anything else that is no switch is refused. */
export function mcpReadSwitches(params: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const read = { ...params };
  for (const key of keys) {
    const value = params[key];
    if (value === undefined || value === null || typeof value === "boolean") continue;
    const word = typeof value === "string" ? value.trim().toLowerCase() : "";
    if (typeof value === "string" && !word) {
      read[key] = undefined;
      continue;
    }
    if (word !== "true" && word !== "false") throw new Error(`${key} must be true or false`);
    read[key] = word === "true";
  }
  return read;
}

/** A coordinate that has to be given: a number, also as text. Null, an empty text or true is none, and was taken as 0 or 1. */
export function mcpCoordinate(value: unknown): number {
  return asNumber(value) ?? Number.NaN;
}

/** The corner or normal numbers of a mesh. One that is none shifted all that follow when it was left out, so it is refused. */
export function mcpMeshNumbers(value: unknown, name: string): number[] {
  if (value === undefined || value === null || value === "") return [];
  if (!Array.isArray(value)) throw new Error(`${name} must be a list of numbers`);
  const bad = value.findIndex((entry) => typeof entry !== "number" || !Number.isFinite(entry));
  if (bad >= 0) throw new Error(`${name}[${bad}] is not a finite number; the mesh is damaged`);
  return value as number[];
}

/** A text field where a number is as good as its digits, such as a drawing number or a place card. Anything else is refused. */
export function mcpTextField(value: unknown, name: string): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") throw new Error(`${name} must be text`);
  return value.trim() ? value : "";
}
