/**
 * The catalogue as one HTML page that lays itself out in A4 sheets: it fills a sheet, starts the next when a row no
 * longer fits, and only then writes the page numbers into the contents and the index. Printed by build.mjs.
 */
import { escape, RIGHT_TO_LEFT, renderCatalogueHtml } from "../catalogue-print/layout.mjs";

export { RIGHT_TO_LEFT };

/** Only these lists of sizes are cut short; boards, fans, sockets and patterns are printed in full. */
const SIZE_LISTS = new Set(["threadSize", "screwBossSize", "brickCommonSize", "brickType"]);
const MAX_CHOICE_CHARS = 280;
/** A shape whose rows are mostly those of an earlier one of its section lists only what differs. */
const SHARED_MIN_ROWS = 8;
const SHARED_SHARE = 0.7;

function shortValues(setting, strings) {
  if (setting.kind !== "choice" || !SIZE_LISTS.has(setting.id) || setting.values.length <= MAX_CHOICE_CHARS) return setting.values;
  const all = setting.values.split(" · ");
  const kept = [];
  for (const value of all) {
    if ([...kept, value].join(" · ").length > MAX_CHOICE_CHARS - 30) break;
    kept.push(value);
  }
  return `${kept.join(" · ")} … ${strings.choicesInAll.replace("{count}", all.length)}`;
}

/** The list that turns one entry into another differs on every page of a section without saying anything new. */
const ENTRY_CHOICES = new Set(["brickType", "skadisPart"]);
const rowKey = (setting) => ENTRY_CHOICES.has(setting.id) ? setting.id : [setting.id, setting.label, setting.kind, setting.start, setting.values, setting.plus ? "+" : "", setting.hint, setting.when].join("\u0000");

/** The rows the panel shows at once first, then each group that a switch or choice brings up, together. */
export function groupByCondition(rows) {
  const groups = new Map([["", []]]);
  for (const row of rows) {
    if (!groups.has(row.when)) groups.set(row.when, []);
    groups.get(row.when).push(row);
  }
  return [...groups.values()].flat();
}

/** A long hint that many shapes share is printed where it first appears; later rows point to that shape. */
const LONG_HINT = 120;

/** Which earlier shape of the section a shape can point to, and the rows that differ from it. */
export function compareWithSection(shape, earlier) {
  let best = null;
  for (const other of earlier) {
    if (other.base || other.shape.settings.length < SHARED_MIN_ROWS) continue;
    const keys = new Set(other.shape.settings.map(rowKey));
    const same = shape.settings.filter((setting) => keys.has(rowKey(setting))).length;
    const share = same / Math.max(1, shape.settings.length);
    if (same >= SHARED_MIN_ROWS && share >= SHARED_SHARE && (!best || same > best.same)) best = { other: other.shape, keys, same };
  }
  if (!best) return null;
  // By name: the same field can be called something else in another shape, and the reader only sees the name.
  const labels = new Set(shape.settings.map((setting) => setting.label));
  return {
    base: best.other,
    rows: shape.settings.filter((setting) => !best.keys.has(rowKey(setting))),
    missing: [...new Set(best.other.settings.filter((setting) => !labels.has(setting.label)).map((setting) => setting.label))],
  };
}

export function prepare(sections, texts, strings, language = "en") {
  return sections.map((section, index) => {
    const earlier = [];
    const shapes = section.shapes.map((shape) => {
      const text = texts[shape.id];
      if (!text?.about || !text?.example) throw new Error(`Shape catalogue: no text for "${shape.id}" in docs/shape-catalogue/texts.${language}.json`);
      const shared = compareWithSection(shape, earlier);
      earlier.push({ shape, base: shared?.base });
      return {
        id: shape.id,
        name: shape.name.replace(/\n/g, " / "),
        icon: shape.icon,
        about: text.about,
        example: text.example,
        note: shape.note ?? "",
        sharedWith: shared ? { id: shared.base.id, name: shared.base.name.replace(/\n/g, " / "), missing: shared.missing } : null,
        rows: groupByCondition(shared ? shared.rows : shape.settings).map((setting) => ({
          label: setting.label,
          start: setting.kind === "switch" || setting.start.length <= 40 ? setting.start : `${setting.start.slice(0, 38)}…`,
          values: shortValues(setting, strings),
          plus: Boolean(setting.plus),
          kind: setting.kind,
          hint: setting.hint,
          when: setting.when,
        })),
      };
    });
    return { number: String(index + 1).padStart(2, "0"), id: section.id, name: section.name, shapes };
  });
}

const SHAPE_STYLE = `
.mosaic { margin-top: 16mm; display: grid; grid-template-columns: repeat(6, 1fr); gap: 3.5mm; }
.mosaic div { aspect-ratio: 1; background: #fff; border: 0.6pt solid #ede4d4; border-radius: 3.5mm; display: grid; place-items: center; }
.mosaic img { width: 80%; height: 80%; object-fit: contain; }
.shape-head { display: flex; gap: 3.5mm; align-items: center; padding: 2.4mm 0 2mm; border-top: 1.4pt solid #965204; margin-top: 3mm; }
.shape-head img { width: 17mm; height: 17mm; object-fit: contain; flex: none; background: #fff; border: 0.6pt solid #ede4d4; border-radius: 2.5mm; }
.shape-head h3, .shape-head .again { margin: 0 0 0.6mm; font-size: 12.5pt; font-weight: 700; }
.shape-head p { margin: 0; font-size: 8.8pt; line-height: 1.4; }
.shape-head p.example { color: #6f5c48; }
.shared { margin: 0 0 1.5mm; font-size: 8.3pt; color: #6f5c48; line-height: 1.4; }
.shared a { color: #965204; font-weight: 700; }
`;

/** Runs in the browser: fills the sheets. Kept as plain script text, it has no part in the node side. */
const LAYOUT = `
const LONG_HINT = ${LONG_HINT};

// Only the numbers are left to right; the note behind them ("type up to 160") keeps the direction of its language.
const values = (row) => {
  const range = row.kind === "number" && /^([-−\\d][^(（]*?)(\\s*[(（].*)?$/.exec(row.values);
  const text = range ? isolated(range[1], "number") + (range[2] ? isolated(range[2], "note") : "") : isolated(row.values, row.kind);
  return text + (row.plus ? ' <span class="typed">+</span>' : "");
};

renderHowToPages();

newPage(s.contents);
area.append(el("h2", "title", esc(s.contents)));
const tocSlots = new Map();
for (const section of data.sections) {
  const row = el("a", "toc", '<span class="no">' + section.number + '</span><span>' + esc(section.name) + '</span><span class="count">' + esc(section.shapes.length === 1 ? s.shapesOne : say("shapesMany", { count: section.shapes.length })) + '</span><span class="at"></span>');
  row.href = "#section-" + section.id;
  area.append(row);
  tocSlots.set(section.id, row.querySelector(".at"));
}
const indexRow = el("a", "toc", '<span class="no"></span><span>' + esc(s.index) + '</span><span class="count"></span><span class="at"></span>');
indexRow.href = "#index";
area.append(indexRow);

const shapePages = new Map();
const printedHints = new Map();
function table() {
  const node = el("table", "", '<colgroup><col style="width:22%"><col style="width:12%"><col style="width:33%"><col style="width:33%"></colgroup><thead><tr><th>' + esc(s.colSetting) + "</th><th>" + esc(s.colStart) + "</th><th>" + esc(s.colValues) + "</th><th>" + esc(s.colHint) + "</th></tr></thead><tbody></tbody>");
  return node;
}
// The headings become the PDF's bookmarks: a shape has one, on its first sheet.
function shapeHead(shape, continued) {
  const head = el("div", "shape-head", '<img src="' + esc(shape.src) + '" alt=""><div>' + (continued ? '<div class="again">' + esc(say("continued", { name: shape.name })) + "</div>" : "<h3>" + esc(shape.name) + "</h3>") + (continued ? "" : "<p>" + esc(shape.about) + '</p><p class="example">' + esc(say("forExample", { example: shape.example })) + "</p>") + "</div>");
  return head;
}

for (const section of data.sections) {
  newPage(section.name);
  let started = false;
  const sectionHead = el("div", "section-head", "<h2>" + esc(section.name) + "</h2><span>" + esc(say("sectionNumber", { number: section.number }).toUpperCase()) + "</span>");
  sectionHead.id = "section-" + section.id;
  area.append(sectionHead);
  tocSlots.get(section.id).textContent = pageNumber();
  for (const shape of section.shapes) {
    const rows = shape.rows.slice();
    const parts = [shapeHead(shape, false)];
    parts[0].id = "shape-" + shape.id;
    if (shape.note) parts.push(el("p", "shared", esc(shape.note)));
    if (shape.sharedWith) {
      const missing = shape.sharedWith.missing.length ? " " + say("notHere", { list: shape.sharedWith.missing.join(", ") }) : "";
      const link = '<a href="#shape-' + esc(shape.sharedWith.id) + '">' + esc(shape.sharedWith.name) + "</a>";
      const sameAs = esc(s.sameAs).replace("{name}", link).replace("{page}", shapePages.get(shape.sharedWith.id));
      parts.push(el("p", "shared", sameAs + esc(missing) + (rows.length ? " " + esc(s.differentHere) : "")));
    }
    let body = null;
    let lastWhen = "";
    const addRow = (row) => {
      const nodes = [];
      if (row.when !== lastWhen && row.when) nodes.push(el("tr", "when", '<td colspan="4">' + esc(say("shownWith", { condition: row.when })) + "</td>"));
      lastWhen = row.when;
      const key = row.label + "|" + row.hint;
      const known = row.hint.length > LONG_HINT ? printedHints.get(key) : null;
      const hint = known && known.id !== shape.id ? say("hintAsFor", { name: known.name, page: known.page }) : row.hint;
      nodes.push(el("tr", "", '<td class="name">' + esc(row.label) + "</td><td>" + isolated(row.start, row.kind) + "</td><td>" + values(row) + '</td><td class="hint">' + esc(hint) + "</td>"));
      body.tBodies[0].append(...nodes);
      return nodes;
    };
    // Where a long hint really stands, once its row has its sheet.
    const remember = (row) => {
      const key = row.label + "|" + row.hint;
      if (row.hint.length > LONG_HINT && !printedHints.has(key)) printedHints.set(key, { id: shape.id, name: shape.name, page: pageNumber() });
    };
    // The head stays with its first rows.
    const startBlock = () => {
      for (const part of parts) area.append(part);
      if (rows.length) { body = table(); area.append(body); lastWhen = ""; for (const row of rows.slice(0, 3)) addRow(row); }
    };
    startBlock();
    if (!fits()) {
      for (const part of parts) part.remove();
      if (body) body.remove();
      newPage(section.name);
      startBlock();
    }
    shapePages.set(shape.id, pageNumber());
    rows.slice(0, 3).forEach(remember);
    for (const row of rows.slice(3)) {
      const nodes = addRow(row);
      if (!fits()) {
        for (const node of nodes) node.remove();
        newPage(section.name);
        area.append(shapeHead(shape, true));
        body = table();
        area.append(body);
        lastWhen = "";
        addRow(row);
      }
      remember(row);
    }
  }
}

const all = data.sections.flatMap((section) => section.shapes).sort((a, b) => a.name.localeCompare(b.name, data.locale));
let columns = null;
function indexPage(first) {
  newPage(s.indexPage);
  if (first) { const title = el("h2", "title", esc(s.index)); title.id = "index"; area.append(title); indexRow.querySelector(".at").textContent = pageNumber(); }
  columns = el("div", "index");
  area.append(columns);
}
indexPage(true);
for (const shape of all) {
  const row = el("a", "", "<span>" + esc(shape.name) + "</span><span>" + shapePages.get(shape.id) + "</span>");
  row.href = "#shape-" + shape.id;
  columns.append(row);
  if (!fits()) { row.remove(); indexPage(false); columns.append(row); }
}
finalizeDocument();
`;

export function renderPage({ sections, version, strings, language, htmlLang, locale, wordmark, assetUrl }) {
  const withSrc = sections.map((section) => ({ ...section, shapes: section.shapes.map((shape) => ({ ...shape, src: assetUrl(shape.icon) })) }));
  const all = withSrc.flatMap((section) => section.shapes);
  const mosaic = withSrc.filter((section) => section.shapes.length > 1).slice(0, 12).map((section) => `<div><img src="${escape(section.shapes[section.id === "basic" ? 0 : 1].src)}" alt=""></div>`).join("");
  const say = (key, values) => strings[key].replace(/\{(\w+)\}/g, (match, name) => (name in values ? values[name] : match));
  const coverHtml = `<div class="page cover"><div class="cover-inner"><img class="wordmark" src="${escape(wordmark)}" alt="layerling"><h1>${escape(strings.coverTitleStart)} <span>${escape(strings.coverTitleEnd)}</span></h1>
<p>${escape(strings.coverText)}</p>
<div class="chips"><span>${escape(say("version", { version }))}</span><span>${escape(say("shapeCount", { count: all.length }))}</span><span>${escape(say("sectionCount", { count: withSrc.length }))}</span></div><div class="mosaic">${mosaic}</div></div></div>`;
  return renderCatalogueHtml({
    htmlLang,
    language,
    extraStyle: SHAPE_STYLE,
    coverHtml,
    data: { sections: withSrc, version, strings, locale },
    layoutScript: LAYOUT,
  });
}
