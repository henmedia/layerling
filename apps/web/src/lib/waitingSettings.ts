/*
 * A revolve's settings and a sketch's fill reach the editor whole, made from the body as it stands, and the body is built
 * with them a moment later. A second one chosen before that carried the old value of the first and took it back. So the
 * panel says which fields were asked for, and those are laid over the settings that still wait (Audit gp35-27).
 */

type Fields = Record<string, unknown>;

/** Beside the settings, never in them: nothing of it can get into a design. */
const askedFields = new WeakMap<object, Fields>();

/** `settings` with the fields that were changed in them; an object among those holds only its own changed fields. */
export function withAskedFields<T extends object>(settings: T, fields: { [Key in keyof T]?: unknown }): T {
  askedFields.set(settings, fields as Fields);
  return settings;
}

/** Settings a body waits to be built with, and those it had when they were asked for (as JSON). */
export type WaitingSettings<T> = { base: string; settings: T };

const isObject = (value: unknown): value is Fields => typeof value === "object" && value !== null && !Array.isArray(value);

function laidOver(under: Fields, fields: Fields, asked: Fields): Fields {
  const next = { ...under };
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) delete next[key];
    else if (isObject(value)) next[key] = isObject(under[key]) ? laidOver(under[key], value, value) : asked[key];
    else next[key] = value;
  }
  return next;
}

/** `asked` over what waits for the same body (`committed`: the settings it stands with); `asked` itself where nothing does. */
export function overWaiting<T extends object>(waiting: WaitingSettings<T> | undefined, committed: unknown, asked: T): T {
  const fields = askedFields.get(asked);
  if (!waiting || !fields || waiting.base !== JSON.stringify(committed ?? null)) return asked;
  return laidOver(waiting.settings as Fields, fields, asked as Fields) as T;
}
