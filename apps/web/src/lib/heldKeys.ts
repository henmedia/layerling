/**
 * The editor's keys that do their work once per press, however long they are held: every repeat of a held key would
 * paste or duplicate once more, or switch a mode or a window on and off again. The keys that go on by being held -
 * undo and redo, the arrows, turning - are not among them. Held, the keys stay kept from the browser (Ctrl+D is its
 * bookmark), so whoever asks has to call `preventDefault` as for the first press.
 */
const ONCE_WITH_CTRL = new Set(["v", "d", "b", "g", "l", "h", "e", "i"]);
const ONCE_WITH_CTRL_SHIFT = new Set(["v", "g", "l", "h", "o"]);
/** Alone or with Shift: see-through, mirror and multicolor, align, notes, edit group, fillet and chamfer. */
const ONCE_ALONE = new Set(["t", "m", "l", "n", "e", "b"]);

type HeldKey = { repeat?: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean };

/** Whether this is the repeat of a held key that has done its work with the first press. `key` as `pressedKey` reads it. */
export function heldKeyIsDone(event: HeldKey, key: string) {
  if (!event.repeat || event.altKey) return false;
  if (!event.ctrlKey && !event.metaKey) return ONCE_ALONE.has(key);
  return (event.shiftKey ? ONCE_WITH_CTRL_SHIFT : ONCE_WITH_CTRL).has(key);
}
