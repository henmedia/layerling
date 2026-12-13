/**
 * Ein Zahlenfeld, in das gesprungen wird, stellt seinen ganzen Wert zur
 * Ueberschreibung bereit.
 *
 * Am Schreibtisch ist das bequem, auf einem Tablet ist es der Unterschied
 * zwischen benutzbar und nicht: Die Dezimaltastatur hat **keine Pfeiltasten**,
 * mit denen sich der Schreibzeiger setzen liesse, und ein Feld von fuenf
 * Zeichen trifft man mit dem Finger nicht stellengenau. Ohne Markierung muss
 * man aus "20.00" Zeichen fuer Zeichen eine "35" loeschen - und wer dabei
 * danebentippt, bekommt "23.000".
 *
 * Das Feld fuer den Exportnamen macht es seit jeher so; hier ist dieselbe
 * Bewegung fuer die Zahlenfelder, an einer Stelle und mit Namen.
 */
export type SelectableField = {
  value: string;
  select: () => void;
};

/** Max pointer travel in pixels that still counts as a click rather than a drag-selection inside a field. */
const CLICK_DRAG_TOLERANCE_PX = 4;

type MouseDownState = {
  target: EventTarget;
  x: number;
  y: number;
};

let activeMouseDown: MouseDownState | null = null;
/** Fields that already hold a mouseup guard for the current press. */
const guardedFields = new WeakSet<EventTarget>();
let trackingMouse = false;

function ensureMouseTracking() {
  if (trackingMouse || typeof window === "undefined") return;
  trackingMouse = true;
  window.addEventListener(
    "mousedown",
    (event) => {
      activeMouseDown = { target: event.target as EventTarget, x: event.clientX, y: event.clientY };
    },
    true,
  );
  // Clear after bubble phase so a field's own mouseup listener sees the click before it resets.
  window.addEventListener(
    "mouseup",
    () => {
      activeMouseDown = null;
    },
    false,
  );
  window.addEventListener(
    "blur",
    () => {
      activeMouseDown = null;
    },
    false,
  );
}

ensureMouseTracking();

/**
 * Markiert den ganzen Wert. Gibt zurueck, ob etwas zu markieren war - ein
 * leeres Feld bleibt unberuehrt, damit der Schreibzeiger dort einfach steht,
 * wo er hingehoert.
 *
 * Bei einem Mausklick in ein noch nicht fokussiertes Feld feuert `focus` schon
 * bei `mousedown`, und das folgende `mouseup` wuerde die Markierung sofort
 * wieder aufheben. Deshalb haelt ein einmaliger `mouseup`-Waechter die
 * Markierung fuer diesen Klick fest; ein Ziehen zum Teilmarkieren (> 4 px) oder
 * ein zweiter Klick im bereits fokussierten Feld bleibt unberuehrt.
 */
export function selectWholeValue(field: SelectableField | null | undefined): boolean {
  ensureMouseTracking();
  if (!field || field.value === "") return false;
  field.select();
  const down = activeMouseDown;
  const target = field as unknown as EventTarget;
  // One guard per click: a formula field selects again after its draft re-renders (useLayoutEffect), still in the same click.
  if (down && down.target === target && typeof target.addEventListener === "function" && !guardedFields.has(target)) {
    guardedFields.add(target);
    const cleanup = () => {
      guardedFields.delete(target);
      target.removeEventListener("mouseup", keepSelection);
      target.removeEventListener("blur", cleanup);
      target.removeEventListener("keydown", cleanup);
      window.removeEventListener("mouseup", cleanup);
    };
    const keepSelection = (event: Event) => {
      cleanup();
      const mouse = event as MouseEvent;
      if (typeof mouse.clientX === "number" && typeof mouse.clientY === "number") {
        if (Math.hypot(mouse.clientX - down.x, mouse.clientY - down.y) > CLICK_DRAG_TOLERANCE_PX) return;
      }
      event.preventDefault();
      if (field.value !== "") field.select();
    };
    target.addEventListener("mouseup", keepSelection);
    target.addEventListener("blur", cleanup);
    target.addEventListener("keydown", cleanup);
    // Released outside the field (a drag out of it): the guard ends with this press, and a later click in the
    // already focused field places the caret as usual. Bubble phase on the window, so it runs after the field's own.
    window.addEventListener("mouseup", cleanup);
  }
  return true;
}
