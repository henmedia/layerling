import { editorHistoryEntry, workplaneForHistoryIndex } from "@/lib/editorHistory";
import { designPartsOf, sameNotes, type HeldDesignState, type ServerDesignParts } from "@/lib/serverDesignParts";

/**
 * What is here and what the server file holds as one design, for the browser's copy (lib/serverDesignParts.ts): the
 * bodies of one side with their history, the files and notes of both. Notes the taken side did not have are one step more
 * to undo, as in the editor. `bodies` says whose were taken; `alike`, that it is the server's state and nothing else.
 */
export function mergedDesign(parts: ServerDesignParts, mine: HeldDesignState, theirs: HeldDesignState, sameFile: boolean) {
  const { attachments, notes, bodies, filesDiffer, notesDiffer } = parts.merged(designPartsOf(mine), designPartsOf(theirs), { mine: mine.bodies, theirs: theirs.bodies, sameFile });
  const from = bodies === "mine" ? mine : theirs;
  let { history, historyIndex } = from;
  if (!sameNotes(notes, designPartsOf(from).notes)) {
    history = [...history.slice(0, historyIndex + 1), editorHistoryEntry(from.shapes, [], notes, workplaneForHistoryIndex(history, historyIndex) ?? undefined)];
    historyIndex = history.length - 1;
  }
  const state = { shapes: from.shapes, history, historyIndex, assets: from.assets, attachments };
  return { state, bodies, alike: from.bodies === theirs.bodies && !filesDiffer && !notesDiffer };
}
