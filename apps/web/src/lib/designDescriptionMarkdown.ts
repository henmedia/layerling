/**
 * A design's description shown as Markdown (Discussion #2278). It is written like notes, one thing a line
 * ("Size: 40 mm", "Printed: yes"), while Markdown joins such lines into one paragraph. So every line a
 * person typed stays a line: the text is cut into its blocks at the empty lines, and within a block two
 * lines Markdown would join are set apart. Lists, tables, quotes and fenced code are left as they are.
 */

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const BLOCK_START = /^ {0,3}(#{1,6}(\s|$)|>|[-*+](\s|$)|\d{1,9}[.)](\s|$)|([-*_])(\s*\5){2,}\s*$)/;

function joinedByMarkdown(previous: string, line: string) {
  // An indented line goes on the list item above it; a line that starts a block of its own is never joined.
  if (/^\s/.test(line) || BLOCK_START.test(line) || FENCE.test(line)) return false;
  // The rows of a table belong together.
  if (previous.includes("|") && line.includes("|")) return false;
  // A heading and a rule end by themselves.
  return !/^ {0,3}#{1,6}(\s|$)/.test(previous);
}

/** The blocks of a description, each a piece of Markdown of its own that keeps the lines as typed. */
export function designDescriptionBlocks(text: string): string[] {
  const blocks: string[] = [];
  let lines: string[] = [];
  let fence: string | null = null;
  let previous: string | null = null;
  const end = () => {
    if (lines.length) blocks.push(lines.join("\n"));
    lines = [];
    previous = null;
  };
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (fence !== null) {
      lines.push(line);
      if (line.trimStart().startsWith(fence)) fence = null;
      previous = null;
      continue;
    }
    if (!line.trim()) {
      end();
      continue;
    }
    if (previous !== null && joinedByMarkdown(previous, line)) lines.push("");
    lines.push(line);
    fence = FENCE.exec(line)?.[1] ?? null;
    previous = fence === null ? line : null;
  }
  end();
  return blocks;
}
