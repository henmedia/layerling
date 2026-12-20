/*
 * The time and name of an earlier state of the design, and the wish to see the list of steps: kept apart from
 * HistoryViewOverlay.tsx, which loads when the history view is opened (Antigravity round 22).
 */

/** Whether the list of steps is open, kept for the next time the view opens (#1023). */
export const STEP_LIST_STORAGE_KEY = "layerling.editor.historyViewList";

/** Has the list of steps open the next time the view opens: the note that a stored copy kept fewer steps leads there (#1728). */
export function requestHistoryStepList() {
  try {
    window.localStorage.setItem(STEP_LIST_STORAGE_KEY, "true");
  } catch {
    // The view opens without the list then.
  }
}

/**
 * Wann ein Stand entstanden ist, in der Sprache der Oberflaeche. Staende aus
 * Projekten von vor dieser Angabe haben keine Zeit; dann steht hier nichts.
 */
export function formatHistoryStateTime(at: number | undefined, language: string) {
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

/**
 * Der Zusatz, den ein Projekt oder eine Datei aus einem frueheren Stand im
 * Namen traegt: die Zeit des Standes, lesbar und ohne Zeichen, die ein
 * Dateiname nicht mag. Ohne Zeit gibt es keinen Zusatz - dann heisst die
 * Kopie wie jede andere Kopie.
 */
export function historyStateNameSuffix(at: number | undefined) {
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}.${pad(date.getMinutes())}`;
}
