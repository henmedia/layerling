import { foldTyped } from "@/lib/commandSearch";

/** What is typed into the start page's search, as it is looked for: trimmed, lower-case and folded; empty means no search. */
export function designQuery(text: string): string {
  return foldTyped(text.trim().toLowerCase());
}

/** Whether a name holds the query. `query` comes from designQuery. */
export function nameMatchesQuery(name: string, query: string): boolean {
  return foldTyped(name.toLowerCase()).includes(query);
}

/** Whether a design answers the query: its name, or its description, whose words work as tags (Discussion #2278). */
export function designMatchesQuery(design: { name: string; description?: string }, query: string): boolean {
  return nameMatchesQuery(design.name, query) || (design.description ? nameMatchesQuery(design.description, query) : false);
}
