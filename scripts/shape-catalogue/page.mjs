/**
 * The catalogue as one HTML page that lays itself out in A4 sheets: it fills a sheet, starts the next when a row no
 * longer fits, and only then writes the page numbers into the contents and the index. Printed by build.mjs.
 */
const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MAX_CHOICE_CHARS = 280;
/** A shape whose rows are mostly those of an earlier one of its section lists only what differs. */
const SHARED_MIN_ROWS = 8;
const SHARED_SHARE = 0.7;

function shortValues(setting) {
  if (setting.kind !== "choice" || setting.values.length <= MAX_CHOICE_CHARS) return setting.values;
  const all = setting.values.split(" · ");
  const kept = [];
  for (const value of all) {
    if ([...kept, value].join(" · ").length > MAX_CHOICE_CHARS - 30) break;
    kept.push(value);
  }
  return `${kept.join(" · ")} … (${all.length} choices in all)`;
}

/** The list that turns one entry into another differs on every page of a section without saying anything new. */
const ENTRY_CHOICES = new Set(["brickType", "skadisPart"]);
const rowKey = (setting) => ENTRY_CHOICES.has(setting.id) ? setting.id : [setting.id, setting.label, setting.kind, setting.start, setting.values, setting.hint, setting.when].join("\u0000");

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

export function prepare(sections, texts) {
  return sections.map((section, index) => {
    const earlier = [];
    const shapes = section.shapes.map((shape) => {
      const text = texts[shape.id];
      if (!text?.about || !text?.example) throw new Error(`Shape catalogue: no text for "${shape.id}" in docs/shape-catalogue/texts.en.json`);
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
          values: shortValues(setting),
          hint: setting.hint,
          when: setting.when,
        })),
      };
    });
    return { number: String(index + 1).padStart(2, "0"), id: section.id, name: section.name, shapes };
  });
}

const STYLE = `
@page { size: A4; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; background: #fff; color: #231a11; font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif; }
a { color: inherit; text-decoration: none; }
.page { position: relative; width: 210mm; height: 297mm; overflow: hidden; page-break-after: always; padding: 14mm 13mm 0; }
.area { height: 267mm; overflow: hidden; display: flow-root; }
.foot { position: absolute; left: 13mm; right: 13mm; bottom: 7mm; display: flex; justify-content: space-between; border-top: 0.6pt solid #ede4d4; padding-top: 2mm; font-size: 7.5pt; color: #6f5c48; }
.cover { padding: 0; background: #fbf8f0; }
.cover-inner { padding: 26mm 18mm; }
.cover img.wordmark { height: 15mm; display: block; }
.cover h1 { margin: 26mm 0 5mm; font-size: 46pt; line-height: 1.02; letter-spacing: -0.02em; }
.cover h1 span { display: block; color: #965204; }
.cover p { margin: 0; max-width: 140mm; font-size: 13pt; line-height: 1.5; color: #6f5c48; }
.chips { margin-top: 8mm; display: flex; gap: 3mm; }
.chips span { padding: 1.6mm 4mm; border-radius: 99px; background: #f6ecd9; color: #965204; font-size: 9.5pt; font-weight: 700; }
.mosaic { margin-top: 16mm; display: grid; grid-template-columns: repeat(6, 1fr); gap: 3.5mm; }
.mosaic div { aspect-ratio: 1; background: #fff; border: 0.6pt solid #ede4d4; border-radius: 3.5mm; display: grid; place-items: center; }
.mosaic img { width: 80%; height: 80%; object-fit: contain; }
h2.title { margin: 0 0 4mm; font-size: 22pt; letter-spacing: -0.01em; }
.lead { margin: 0 0 4mm; font-size: 10pt; line-height: 1.5; color: #6f5c48; }
.card { margin: 0 0 3mm; padding: 3.2mm 4mm; border: 0.6pt solid #ede4d4; border-radius: 2.5mm; background: #fbf8f0; font-size: 9.2pt; line-height: 1.45; }
.card b { display: block; margin-bottom: 0.6mm; font-size: 10pt; }
.toc { display: flex; align-items: baseline; gap: 3mm; padding: 2.1mm 0; border-bottom: 0.6pt solid #ede4d4; font-size: 11pt; }
.toc .no { width: 8mm; font-weight: 700; color: #965204; }
.toc .count { margin-left: auto; font-size: 8.5pt; color: #6f5c48; }
.toc .at { width: 10mm; text-align: right; font-weight: 700; }
.section-head { margin: 0 0 4mm; padding: 3mm 4mm; border-radius: 2.5mm; background: #f6ecd9; display: flex; justify-content: space-between; align-items: baseline; }
.section-head h2 { margin: 0; font-size: 16pt; }
.section-head span { font-size: 8.5pt; color: #965204; font-weight: 700; }
.shape-head { display: flex; gap: 3.5mm; align-items: center; padding: 2.4mm 0 2mm; border-top: 1.4pt solid #965204; margin-top: 3mm; }
.shape-head img { width: 17mm; height: 17mm; object-fit: contain; flex: none; background: #fff; border: 0.6pt solid #ede4d4; border-radius: 2.5mm; }
.shape-head h3, .shape-head .again { margin: 0 0 0.6mm; font-size: 12.5pt; font-weight: 700; }
.shape-head p { margin: 0; font-size: 8.8pt; line-height: 1.4; }
.shape-head p.example { color: #6f5c48; }
.shared { margin: 0 0 1.5mm; font-size: 8.3pt; color: #6f5c48; line-height: 1.4; }
.shared a { color: #965204; font-weight: 700; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 7.7pt; line-height: 1.32; }
th { text-align: left; font-size: 6.6pt; letter-spacing: 0.07em; text-transform: uppercase; color: #6f5c48; border-bottom: 0.6pt solid #cbbfa8; padding: 0.8mm 1.5mm; }
td { vertical-align: top; padding: 0.9mm 1.5mm; border-bottom: 0.4pt solid #f1eadc; overflow-wrap: anywhere; }
td.name { font-weight: 700; }
td.hint { color: #6f5c48; }
tr.when td { background: #f3ece0; font-weight: 700; color: #965204; font-size: 7.3pt; }
.typed { color: #965204; font-weight: 700; }
.index { column-count: 3; column-gap: 7mm; }
.index a { display: flex; justify-content: space-between; gap: 2mm; padding: 0.4mm 0; border-bottom: 0.4pt solid #f1eadc; font-size: 7.6pt; break-inside: avoid; }
`;

/** Runs in the browser: fills the sheets. Kept as plain script text, it has no part in the node side. */
const LAYOUT = `
const LONG_HINT = ${LONG_HINT};
const data = JSON.parse(document.getElementById("data").textContent);
const el = (tag, className, html) => { const node = document.createElement(tag); if (className) node.className = className; if (html !== undefined) node.innerHTML = html; return node; };
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const pages = [];
let area = null;
function newPage(label) {
  const page = el("div", "page");
  area = el("div", "area");
  page.append(area);
  const number = pages.length + 2;
  page.append(el("div", "foot", "<span>layerling " + esc(data.version) + " · Shapes and settings</span><span>" + esc(label || "") + " · " + number + "</span>"));
  document.body.append(page);
  pages.push(page);
  return number;
}
const fits = () => area.scrollHeight <= area.clientHeight + 0.5;
const pageNumber = () => pages.length + 1;

const values = (text) => esc(text).replace(/ \\(type up to 100,000\\)/, ' <span class="typed">+</span>');

newPage("How to read");
area.append(el("h2", "title", "How to read this catalogue"));
area.append(el("p", "lead", "Every shape of the library with every setting of its properties panel, with the names, ranges, choices and hints the program itself shows. It is generated from the program, so it matches version " + esc(data.version) + "."));
for (const [head, body] of data.howTo) area.append(el("div", "card", "<b>" + esc(head) + "</b>" + esc(body)));

newPage("Contents");
area.append(el("h2", "title", "Contents"));
const tocSlots = new Map();
for (const section of data.sections) {
  const row = el("a", "toc", '<span class="no">' + section.number + '</span><span>' + esc(section.name) + '</span><span class="count">' + section.shapes.length + (section.shapes.length === 1 ? " shape" : " shapes") + '</span><span class="at"></span>');
  row.href = "#section-" + section.id;
  area.append(row);
  tocSlots.set(section.id, row.querySelector(".at"));
}
const indexRow = el("a", "toc", '<span class="no"></span><span>Alphabetical index</span><span class="count"></span><span class="at"></span>');
indexRow.href = "#index";
area.append(indexRow);

const shapePages = new Map();
const printedHints = new Map();
function table() {
  const node = el("table", "", '<colgroup><col style="width:22%"><col style="width:12%"><col style="width:33%"><col style="width:33%"></colgroup><thead><tr><th>Setting</th><th>Starts at</th><th>Range or choices</th><th>What it does</th></tr></thead><tbody></tbody>');
  return node;
}
// The headings become the PDF's bookmarks: a shape has one, on its first sheet.
function shapeHead(shape, continued) {
  const head = el("div", "shape-head", '<img src="' + esc(shape.src) + '" alt=""><div>' + (continued ? '<div class="again">' + esc(shape.name) + " (continued)</div>" : "<h3>" + esc(shape.name) + "</h3>") + (continued ? "" : "<p>" + esc(shape.about) + '</p><p class="example">For example: ' + esc(shape.example) + "</p>") + "</div>");
  return head;
}

for (const section of data.sections) {
  newPage(section.name);
  let started = false;
  const sectionHead = el("div", "section-head", "<h2>" + esc(section.name) + "</h2><span>SECTION " + section.number + "</span>");
  sectionHead.id = "section-" + section.id;
  area.append(sectionHead);
  tocSlots.get(section.id).textContent = pageNumber();
  for (const shape of section.shapes) {
    const rows = shape.rows.slice();
    const parts = [shapeHead(shape, false)];
    parts[0].id = "shape-" + shape.id;
    if (shape.note) parts.push(el("p", "shared", esc(shape.note)));
    if (shape.sharedWith) {
      const missing = shape.sharedWith.missing.length ? " Not here: " + shape.sharedWith.missing.join(", ") + "." : "";
      parts.push(el("p", "shared", 'Settings as for <a href="#shape-' + esc(shape.sharedWith.id) + '">' + esc(shape.sharedWith.name) + "</a> (page " + shapePages.get(shape.sharedWith.id) + ")." + esc(missing) + (rows.length ? " Different here:" : "")));
    }
    let body = null;
    let lastWhen = "";
    const addRow = (row) => {
      const nodes = [];
      if (row.when !== lastWhen && row.when) nodes.push(el("tr", "when", '<td colspan="4">Shown with ' + esc(row.when) + "</td>"));
      lastWhen = row.when;
      const key = row.label + "|" + row.hint;
      const known = row.hint.length > LONG_HINT ? printedHints.get(key) : null;
      const hint = known && known.id !== shape.id ? "As for " + known.name + ", page " + known.page + "." : row.hint;
      nodes.push(el("tr", "", '<td class="name">' + esc(row.label) + "</td><td>" + esc(row.start) + "</td><td>" + values(row.values) + '</td><td class="hint">' + esc(hint) + "</td>"));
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

const all = data.sections.flatMap((section) => section.shapes).sort((a, b) => a.name.localeCompare(b.name, "en"));
let columns = null;
function indexPage(first) {
  newPage("Index");
  if (first) { const title = el("h2", "title", "Alphabetical index"); title.id = "index"; area.append(title); indexRow.querySelector(".at").textContent = pageNumber(); }
  columns = el("div", "index");
  area.append(columns);
}
indexPage(true);
const perPage = 165;
all.forEach((shape, position) => {
  if (position && position % perPage === 0) indexPage(false);
  const row = el("a", "", "<span>" + esc(shape.name) + "</span><span>" + shapePages.get(shape.id) + "</span>");
  row.href = "#shape-" + shape.id;
  columns.append(row);
});
const tooFull = pages.filter((page) => { const node = page.querySelector(".area"); return node.scrollHeight > node.clientHeight + 0.5; }).map((page) => page.querySelector(".foot").textContent).join("; ") || "0";
document.title = "layerling " + data.version + " · Shapes and settings";
document.body.dataset.overflow = String(tooFull);
document.body.dataset.pages = String(pages.length + 1);
`;

export function renderPage({ sections, version, howTo, wordmark, assetUrl }) {
  const withSrc = sections.map((section) => ({ ...section, shapes: section.shapes.map((shape) => ({ ...shape, src: assetUrl(shape.icon) })) }));
  const all = withSrc.flatMap((section) => section.shapes);
  const mosaic = withSrc.filter((section) => section.shapes.length > 1).slice(0, 12).map((section) => `<div><img src="${escape(section.shapes[section.id === "basic" ? 0 : 1].src)}" alt=""></div>`).join("");
  const data = JSON.stringify({ sections: withSrc, version, howTo }).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>layerling shapes</title><style>${STYLE}</style></head><body>
<div class="page cover"><div class="cover-inner"><img class="wordmark" src="${escape(wordmark)}" alt="layerling"><h1>Shapes&nbsp;<span>and settings</span></h1>
<p>The whole shape library with every setting, what it starts at, how far it goes and what it does.</p>
<div class="chips"><span>Version ${escape(version)}</span><span>${all.length} shapes</span><span>${withSrc.length} sections</span></div><div class="mosaic">${mosaic}</div></div></div>
<script type="application/json" id="data">${data}</script>
<script>window.addEventListener("load", () => {${LAYOUT}});</script>
</body></html>`;
}
