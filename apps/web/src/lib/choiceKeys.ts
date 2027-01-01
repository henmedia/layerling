/** How far an arrow key goes along a row of choices: on to the right or down, back to the left or up, the other way round right to left. */
function choiceStep(key: string, rtl: boolean): 1 | -1 | 0 {
  if (key === "ArrowDown") return 1;
  if (key === "ArrowUp") return -1;
  if (key === "ArrowRight") return rtl ? -1 : 1;
  if (key === "ArrowLeft") return rtl ? 1 : -1;
  return 0;
}

/**
 * The arrow keys on a button that is one of several choices (role radio): they choose the next one, as on the browser's own
 * option buttons, and pass over what is switched off. Returns whether the key was taken: also where there is nothing else to
 * choose, or the editor would move the body with it. With Ctrl, Cmd or Alt the arrows belong to the editor and the browser.
 */
export function stepChoice(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "target">): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || !(event.target instanceof Element)) return false;
  const current = event.target.closest<HTMLElement>('[role="radio"]');
  if (!current) return false;
  const step = choiceStep(event.key, getComputedStyle(current.parentElement ?? current).direction === "rtl");
  if (!step) return false;
  const group = current.closest('[role="radiogroup"]');
  const choices = Array.from(group?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])
    .filter((choice) => choice.closest('[role="radiogroup"]') === group && !choice.matches(':disabled, [aria-disabled="true"]'));
  const at = choices.indexOf(current);
  const next = at < 0 ? undefined : choices[(at + step + choices.length) % choices.length];
  if (next && next !== current) {
    next.focus();
    next.click();
  }
  return true;
}
