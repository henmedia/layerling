/**
 * The start page in the browser's history (gp35r-E). An open design is an entry of its own above the start page, so the
 * browser's Back leads there instead of out of layerling, and Forward into the design again. There are never more than
 * these two: the mark in the entry's state says that the start page lies beneath, and an entry with the mark is written
 * over, whatever comes next (another design, the start page by the Home button). Nothing here goes back or forward by
 * itself, which would come later than it was asked for and could leave layerling after a double click.
 */
const START_BELOW = "layerlingStartBelow";

/** In a page of somebody else the entries would go into that page's history: the address is only written over there. */
export function isFramed(): boolean {
  try {
    return window.parent !== window;
  } catch {
    return true;
  }
}

function state(): Record<string, unknown> {
  const current: unknown = window.history.state;
  return current && typeof current === "object" ? current as Record<string, unknown> : {};
}

export function hasStartBelow(): boolean {
  return state()[START_BELOW] === true;
}

// The state the router keeps in the entry goes along: it reloads the page on the way back to an entry without its own.
function write(how: "pushState" | "replaceState", address: string, below: boolean) {
  const { [START_BELOW]: _before, ...rest } = state();
  window.history[how](below ? { ...rest, [START_BELOW]: true } : rest, "", address);
}

/** What the address shows: a design (`projectId` is null in a bare `/?editor=1`), or null for the start page. */
export function designInAddress(search = window.location.search): { projectId: string | null } | null {
  const params = new URLSearchParams(search);
  return params.get("editor") === "1" || params.has("codexBooleanCase") ? { projectId: params.get("project") } : null;
}

/**
 * The address of a design that opens. `keepClosable`: the tab offers to close itself, or may do so in a moment, which
 * browsers allow only a tab with a single entry; it stays one (there is nothing to go back to in it), and
 * `layStartBelow` catches up later.
 */
export function showDesignAddress(address: string, keepClosable = false) {
  const over = isFramed() || hasStartBelow() || designInAddress() !== null || (keepClosable && window.history.length === 1);
  write(over ? "replaceState" : "pushState", address, over ? hasStartBelow() : true);
}

/** The start page is in front again, other than by Back. */
export function showStartAddress() {
  write("replaceState", "/", hasStartBelow());
}

/** Keeps the start-page marker on an in-design hash entry whose history.state was cleared by the browser. */
export function keepStartBelow() {
  if (isFramed() || hasStartBelow() || designInAddress() === null) return;
  const address = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  write("replaceState", address, true);
}

/**
 * Puts the start page beneath a design that has none: opened by its link or a bookmark, or in a tab that was to stay
 * closable. Called with the first key or click, by which time the other tabs have answered; browsers also pass over
 * entries added before anything was pressed.
 */
export function layStartBelow() {
  if (hasStartBelow() || isFramed() || designInAddress() === null) return;
  const address = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  write("replaceState", "/", false);
  write("pushState", address, true);
}
