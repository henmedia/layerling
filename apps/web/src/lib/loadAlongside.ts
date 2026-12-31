/**
 * What every later part of the program needs besides its own file: the sentences the start page does without. lib/i18n.ts
 * says how they are loaded, lib/programFileRepair.ts asks for them; in a file of its own as those two load each other.
 */
let alongside: (() => Promise<unknown>) | null = null;

export function setLoadedAlongside(load: () => Promise<unknown>): void {
  alongside = load;
}

export function loadedAlongside(): Promise<unknown> | undefined {
  return alongside?.();
}
