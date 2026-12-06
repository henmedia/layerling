/**
 * The address of an open design: `/?editor=1&project=<id>`. A bare `/?editor=1` start gets its design made for it,
 * and the rest of what that address carried (`guide=` of the screenshot script, `diagnose`, `codexBooleanCase`,
 * `simulateUpdate`, `announcementAt`) stays behind it, in the order it came, so a mark at its end still ends it.
 */
export function editorAddress(projectId: string | null, keepFrom?: string): string {
  const own = projectId ? `editor=1&project=${encodeURIComponent(projectId)}` : "editor=1";
  if (keepFrom === undefined) return `/?${own}`;
  const rest = new URLSearchParams(keepFrom);
  rest.delete("editor");
  rest.delete("project");
  const kept = rest.toString();
  return kept ? `/?${own}&${kept}` : `/?${own}`;
}
