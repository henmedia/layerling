/**
 * The arrow keys of a list that opens from a button (role "menu"): Down and Up go to the next and the previous entry,
 * round from the last to the first, Home and End to the first and the last; from outside the list (its button) Down
 * and Home go to the first entry, Up and End to the last. Entries that are switched off are passed over. Returns
 * whether the key moved the focus (and was taken).
 */
export function moveMenuFocus(menu: HTMLElement | null, event: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; preventDefault: () => void }) {
  if (!menu || event.altKey || event.ctrlKey || event.metaKey) return false;
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return false;
  const items = Array.from(menu.querySelectorAll<HTMLElement>("[role=\"menuitem\"], [role=\"menuitemradio\"], [role=\"menuitemcheckbox\"]")).filter(
    (item) => !(item as HTMLButtonElement).disabled && item.getAttribute("aria-disabled") !== "true",
  );
  if (items.length === 0) return false;
  const at = items.indexOf(menu.ownerDocument.activeElement as HTMLElement);
  let next: number;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = items.length - 1;
  else if (at < 0) next = event.key === "ArrowDown" ? 0 : items.length - 1;
  else next = (at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  event.preventDefault();
  items[next].focus();
  return true;
}
