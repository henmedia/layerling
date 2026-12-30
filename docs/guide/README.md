# The user guide

The guide at [layerling.com/guide](https://layerling.com/guide/index.html) (English),
[layerling.com/guide/de](https://layerling.com/guide/de/index.html) (German) and in twenty-six more languages (Arabic,
Brazilian Portuguese, Czech, Danish, Dutch, Finnish, French, Hebrew, Hungarian, Italian, Japanese, Korean, Malay, Norwegian, Polish, Portuguese (Portugal), Romanian, Russian, Simplified Chinese, Slovenian, Spanish, Swedish, Thai, Traditional Chinese, Turkish, Ukrainian) is written here and built into plain static pages;
all twenty-eight interface languages have a guide of their own. It ships with the program: `npm run export` and `npm run dev` build it, nothing else to deploy. The build
also writes a `search-index.json` per language (one entry per section of every chapter), which the search box in the
header of each page reads; nothing to maintain, a new chapter or heading is in it with the next build.

```
docs/guide/
  en/01-getting-started.md    one file per chapter, the number is the order and pairs the languages
  de/01-getting-started.md    the same file name in every language: it is the page's address
  fr/01-getting-started.md    ... /guide/fr/getting-started.html
  images/en/*.webp            the pictures, taken from the running program
  images/de/*.webp            a language with pictures of its own; the others show the English ones
```

A chapter a language has not translated is built from the English one, with a note at the top, so every language has
every chapter. See [../TRANSLATING.md](../TRANSLATING.md).

## Writing a chapter

A chapter starts with `title:` and `summary:` between `---` lines, followed by Markdown: headings (`##`, `###`),
paragraphs, lists, tables, `> **Tip:**` boxes, code. Beyond that:

| Write | Result |
| --- | --- |
| `{{ui:editor.tool.group}}` | the button's name, **read from the interface's own texts** (`messages.de.ts` / `messages.en.ts`), so a renamed button is renamed here, and a key that no longer exists stops the build |
| `[[Ctrl]]+[[Z]]` | keys |
| `[text](chapter:solids-and-holes)` | a link to another chapter of the same language, by its file name without the number |
| `![Caption](shot:hole-after)` | a picture from `images/<language>/hole-after.webp`, with the caption below |
| `![Caption](still:ai-quickstart-powershell)` | the same for a picture taken by hand, a window outside layerling for example; no scene takes it, so `guide:images` does not take it anew either |
| `{{shortcuts}}` | the table of keyboard shortcuts, read from `ShortcutsModal.tsx` - keep the word as it is in a translation, or the page shows the placeholder instead of the table |
| `{{print-table}}` | placed on a line of its own right before a Markdown table, adds a button above the table that prints that table alone (or saves it as a PDF) - keep the word as it is in a translation |
| `::: icon=line {{ui:sketch.line}}` ... `:::` | a tool card with one step per line (`=>` marks what happens next, `>` a tip); an optional first line starting with `= ` gives a one-sentence summary shown under the title and used as the tool's hover card |
| `= One-sentence summary.` | placed right below a `##`/`###` heading (or where a section introduces a button) outside a `:::` block, renders as a lead sentence of the section and can be picked as a tool's hover card (`from: "lead"`); when a section has two leads, each names its button with `{{ui:key}}` |
| `{{shape-sheet}}` | placed on a line of its own, draws the whole shape library in its sections (read from `apps/web/src/lib/shapeLibraryData.ts`) with a print button above it and a line for notes under each shape in print - keep the word as it is in a translation |

**Never type a button's name by hand.** Use `{{ui:...}}`. Explain in your own words, name in the program's words.

**A new feature gets its lines in the guide** - together with the welcome text (`welcome.*`) and its MCP action. The
test `tests/unit/guide.test.ts` checks that de, en, nl, ru and cs (the list at its top) have the same chapters,
sections and pictures and that every interface name, chapter link and picture exists; `tests/unit/guideAllLanguages.test.ts`
checks every language folder for headings that render, `#` links that land, unknown `{{...}}` placeholders and every
MCP tool in the AI chapter.

## The pictures

The pictures are taken by `scripts/guide-screenshots.mjs`, scene by scene (`scripts/guide-scenes.mjs`), once per
language. A scene builds its situation through the MCP bridge and the real buttons, so it needs the development server:

```
npm run dev -- -p 3010
npm run guide:images                                  # every scene in de and en (--lang de,en by default; pass --lang <code> for another language)
node scripts/guide-screenshots.mjs --only fillet-tool --lang de
```

Do not edit source files while the run is going; the editor reloads and the scene times out. Take the pictures anew
before each release so the guide shows the current interface.

A new picture needs a scene in `guide-scenes.mjs` that calls `ctx.shot("<name>")`. Scenes find buttons through
`ctx.t("<message key>")`, so they work across languages.

### The help cards for tools

Tools across the ribbon, sketch mode, view bar and title row explain themselves in a card when the mouse rests on them, and Interactive Help shows the same. The words
are the guide's: `apps/web/src/lib/toolCards.ts` names the section and the text for each tool (a paragraph, a table row with `from: "table"`, a `:::` card with `from: "card"`, or a standalone `= ` lead line with `from: "lead"`), and the build writes them to
`tool-cards.json` in every language. Whoever rewords such a paragraph, table row or `= ` lead line changes the card with it, so its first sentence
should say what the tool does. A new tool needs a line in that table (a test asks for it).

The before-and-after pictures come from `scripts/guide-tool-scenes.mjs`. They hold no words, so there is one of each, in
`images/en`, and `--lang en` takes them. In a chapter the caption is the tool's name: `![{{ui:editor.tool.hull}}](shot:tool-hull)`.
