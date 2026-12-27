/**
 * The help cards of the ribbon (Discussion #3140): what a tool does in a sentence or two, with a picture, when the mouse
 * rests on its button for a moment. The words are the guide's own: this table names, for each tool, the section of the
 * guide and the text in it, and scripts/build-guide.mjs writes them in every language to `tool-cards.json` beside the
 * search index. Like languages.ts this file is read by Node as it stands, so it holds plain data and imports nothing.
 */
export type ToolCardSource = {
  /** The number of the chapter, the same in every language. */
  chapter: string;
  /** The English id of the heading the text stands under; a translation is found by the place of its heading. */
  section: string;
  /**
   * The message key of the tool's name: the card takes the first text of the section that writes `{{ui:key}}`. Without
   * one it takes the section's opening, where that says what the tool does and names the tool only further down.
   */
  key?: string;
  /** Begin at the sentence that names the tool: the text is about something else before it. */
  fromKey?: boolean;
  /** Begin right after the sentence that writes this message key: the text is about something else up to there. */
  after?: string;
  /** Room for more words: up to the sentence that names the tool, where the text says first what it is for. */
  long?: boolean;
  /** At most so many sentences, where the next one leads away from the tool. */
  sentences?: number;
};

export const TOOL_CARDS: Record<string, ToolCardSource> = {
  history: { chapter: "04", section: "looking-back-the-history-view", key: "editor.tool.history" },
  group: { chapter: "05", section: "grouping", key: "editor.tool.group" },
  bundle: { chapter: "05", section: "bundling", key: "editor.tool.bundle" },
  intersect: { chapter: "05", section: "intersection", key: "editor.tool.intersect" },
  cutOut: { chapter: "05", section: "cutting-one-body-out-of-another", key: "editor.tool.cutOut" },
  punch: { chapter: "05", section: "punching-an-outline-through-a-body", key: "editor.tool.punch" },
  ruin: { chapter: "05", section: "breaking-a-brick-wall-into-a-ruin", key: "editor.tool.ruin" },
  hull: { chapter: "05", section: "intersection", key: "editor.tool.hull" },
  blend: { chapter: "05", section: "intersection", key: "editor.tool.blend" },
  adapter: { chapter: "05", section: "intersection", key: "editor.tool.adapter" },
  loftSketches: { chapter: "05", section: "intersection", key: "editor.tool.loftSketches" },
  "clearance-check": { chapter: "10", section: "checking-clearance", key: "editor.tool.clearance", long: true },
  "print-check": { chapter: "11", section: "checking-the-print", key: "editor.tool.printCheck" },
  "layer-check": { chapter: "11", section: "print-analysis-and-layer-view", key: "editor.tool.layerCheck" },
  mirror: { chapter: "04", section: "mirroring", key: "editor.tool.mirror" },
  pivot: { chapter: "04", section: "rotating-and-setting-the-pivot", key: "editor.tool.rotationPivot", after: "workspace.wheelTurnStep", long: true },
  array: { chapter: "04", section: "patterns-row-and-circle", key: "editor.tool.array" },
  holePattern: { chapter: "04", section: "hole-pattern-on-a-face", key: "holePattern.title" },
  faceTool: { chapter: "04", section: "pushing-a-face-out-or-in", key: "faceTool.title" },
  split: { chapter: "05", section: "splitting", key: "editor.tool.split" },
  flexi: { chapter: "09", section: "flexi-joints", key: "editor.tool.flexi" },
  supportRib: { chapter: "11", section: "support-ribs-for-a-tilted-part", key: "supportRib.title", long: true },
  stencilBridges: { chapter: "08", section: "stencils-bridges-for-the-middle-of-letters" },
  cookieCutter: { chapter: "05", section: "intersection", key: "editor.tool.cookieCutter" },
  mold: { chapter: "06", section: "molds-and-dies", key: "editor.tool.mold" },
  chamfer: { chapter: "06", section: "chamfering-and-filleting-edges" },
  fillet: { chapter: "06", section: "chamfering-and-filleting-edges" },
  moulding: { chapter: "06", section: "mouldings-along-edges", key: "editor.tool.moulding" },
  hollow: { chapter: "06", section: "hollowing-bodies" },
  lid: { chapter: "06", section: "a-lid-for-an-open-body", key: "editor.tool.lid" },
  cableChannel: { chapter: "06", section: "a-cable-channel-through-a-body", key: "editor.tool.cableChannel" },
  offset: { chapter: "06", section: "offsetting-bodies" },
  deleteFace: { chapter: "06", section: "deleting-faces" },
  simplify: { chapter: "12", section: "simplifying-an-imported-mesh", key: "simplify.title", fromKey: true },
  makeExact: { chapter: "12", section: "making-an-imported-mesh-exact", key: "editor.tool.makeExact", long: true, sentences: 2 },
  surfaceTexture: { chapter: "03", section: "a-surface-texture", key: "inspector.surfaceTexture" },
  paint: { chapter: "03", section: "painting-in-several-colours", key: "paint.title" },
  align: { chapter: "04", section: "aligning", key: "editor.tool.align" },
  snap: { chapter: "02", section: "grid-and-snapping", key: "editor.tool.snapToGrid", fromKey: true, sentences: 1 },
  drop: { chapter: "11", section: "laying-the-part-right", key: "editor.tool.dropToWorkplane" },
  layFlat: { chapter: "04", section: "laying-flat-on-a-face", key: "editor.tool.layFlat" },
  mateFaces: { chapter: "04", section: "laying-flat-on-a-face", key: "editor.tool.mateFaces" },
  buildPlates: { chapter: "02", section: "build-plates", key: "editor.tool.buildPlates" },
};
