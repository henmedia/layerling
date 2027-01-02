/**
 * Renders the Tools, Settings & Shortcuts catalogue as one self-paginating A4 HTML document
 * in the same visual design as `layerling-shapes.pdf`. Printed by `scripts/tools-catalogue/build.mjs`.
 */
import { escape, RIGHT_TO_LEFT, renderCatalogueHtml } from "../catalogue-print/layout.mjs";

export { RIGHT_TO_LEFT };

const TOOLS_STYLE = `
.chips { flex-wrap: wrap; }
.group-head { padding: 2.2mm 0 1.4mm; border-top: 1.4pt solid #965204; margin-top: 3mm; }
.group-head h3, .group-head .again { margin: 0; font-size: 12pt; font-weight: 700; }
.chapter-note { margin: 0 0 3mm; padding: 2.4mm 3.5mm; border-radius: 2mm; background: #fbf8f0; border: 0.6pt solid #ede4d4; font-size: 8.5pt; color: #6f5c48; }
.kbd { display: inline-block; padding: 0.35mm 1.4mm; border: 0.5pt solid #cbbfa8; border-radius: 1.2mm; background: #fbf8f0; font-family: "Consolas", "Segoe UI", monospace; font-size: 7.2pt; font-weight: 700; color: #231a11; }
.kbd-or { color: #6f5c48; font-size: 7pt; padding: 0 0.8mm; }
.ltr-item { display: inline-block; }
`;

const LAYOUT = `
renderHowToPages();

newPage(s.contents);
area.append(el("h2", "title", esc(s.contents)));
const tocSlots = new Map();
for (const chapter of data.chapters) {
  const count = chapter.groups.reduce((sum, g) => sum + g.rows.length, 0);
  const row = el("a", "toc", '<span class="no">' + chapter.number + '</span><span>' + esc(chapter.title) + '</span><span class="count">' + esc(count === 1 ? s.itemsOne : say("itemsMany", { count })) + '</span><span class="at"></span>');
  row.href = "#chapter-" + chapter.id;
  area.append(row);
  tocSlots.set(chapter.id, row.querySelector(".at"));
}
const indexRow = el("a", "toc", '<span class="no"></span><span>' + esc(s.index) + '</span><span class="count"></span><span class="at"></span>');
indexRow.href = "#index";
area.append(indexRow);

const groupPages = new Map();

function tableFor(group) {
  if (group.kind === "settings") {
    return el("table", "", '<colgroup><col style="width:24%"><col style="width:14%"><col style="width:24%"><col style="width:38%"></colgroup><thead><tr><th>' + esc(s.colSetting) + "</th><th>" + esc(s.colStart) + "</th><th>" + esc(s.colValues) + "</th><th>" + esc(s.colHint) + "</th></tr></thead><tbody></tbody>");
  }
  if (group.kind === "tools") {
    return el("table", "", '<colgroup><col style="width:28%"><col style="width:72%"></colgroup><thead><tr><th>' + esc(s.colTool) + "</th><th>" + esc(s.colHint) + "</th></tr></thead><tbody></tbody>");
  }
  return el("table", "", '<colgroup><col style="width:32%"><col style="width:68%"></colgroup><thead><tr><th>' + esc(s.colShortcut) + "</th><th>" + esc(s.colAction) + "</th></tr></thead><tbody></tbody>");
}

function isolatedLtrItem(part) {
  const split = /^(.+?)\\s+(\\([^)]+\\))$/.exec(part);
  if (split) {
    return '<span class="ltr-item" dir="ltr"><bdi dir="ltr">' + esc(split[1]) + '</bdi> <bdi dir="ltr">' + esc(split[2]) + "</bdi></span>";
  }
  return '<span class="ltr-item" dir="ltr"><bdi dir="ltr">' + esc(part) + "</bdi></span>";
}

function isolatedParts(text, kind) {
  const raw = String(text);
  if (kind === "ltr" && raw.includes(" · ")) {
    return raw.split(" · ").map(isolatedLtrItem).join(" · ");
  }
  if (kind === "choice" && /\\([^)]*\\d[^)]*\\)/.test(raw)) {
    return esc(raw).replace(/\\([^)]*\\d[^)]*\\)/g, (m) => '<bdi dir="ltr">' + m + "</bdi>");
  }
  return isolated(raw, kind);
}

function renderRow(group, row) {
  if (group.kind === "settings") {
    const labelHtml = row.kind === "ltr" ? isolatedParts(row.label, "ltr") : esc(row.label);
    return el("tr", "", '<td class="name">' + labelHtml + "</td><td>" + isolatedParts(row.start, row.kind) + "</td><td>" + isolatedParts(row.values, row.kind) + '</td><td class="hint">' + escProse(row.hint) + "</td>");
  }
  if (group.kind === "tools") {
    return el("tr", "", '<td class="name">' + esc(row.name) + '</td><td class="hint">' + escProse(row.hint) + "</td>");
  }
  const keysHtml = row.combos.map((c) => '<span class="kbd"><bdi dir="ltr">' + esc(c) + "</bdi></span>").join('<span class="kbd-or">' + esc(s.or) + "</span>");
  return el("tr", "", "<td>" + keysHtml + "</td><td>" + escProse(row.label) + "</td>");
}

function groupHead(group, continued) {
  return el("div", "group-head", continued ? '<div class="again">' + esc(say("continued", { name: group.title })) + "</div>" : "<h3>" + esc(group.title) + "</h3>");
}

for (const chapter of data.chapters) {
  newPage(chapter.title);
  const head = el("div", "section-head", "<h2>" + esc(chapter.title) + "</h2><span>" + esc(say("chapterNumber", { number: chapter.number }).toUpperCase()) + "</span>");
  head.id = "chapter-" + chapter.id;
  area.append(head);
  tocSlots.get(chapter.id).textContent = pageNumber();
  if (chapter.note) {
    area.append(el("p", "chapter-note", esc(chapter.note)));
  }
  for (const group of chapter.groups) {
    const rows = group.rows.slice();
    if (!rows.length) continue;
    let gh = groupHead(group, false);
    gh.id = "group-" + group.id;
    let tbl = tableFor(group);
    const startBlock = () => {
      area.append(gh);
      area.append(tbl);
      for (const row of rows.slice(0, 3)) tbl.tBodies[0].append(renderRow(group, row));
    };
    startBlock();
    if (!fits()) {
      gh.remove();
      tbl.remove();
      newPage(chapter.title);
      gh = groupHead(group, false);
      gh.id = "group-" + group.id;
      tbl = tableFor(group);
      startBlock();
    }
    groupPages.set(group.id, pageNumber());
    for (const row of rows.slice(3)) {
      const tr = renderRow(group, row);
      tbl.tBodies[0].append(tr);
      if (!fits()) {
        tr.remove();
        newPage(chapter.title);
        area.append(groupHead(group, true));
        tbl = tableFor(group);
        area.append(tbl);
        tbl.tBodies[0].append(renderRow(group, row));
      }
    }
  }
}

const rawIndexEntries = data.chapters
  .flatMap((chapter) => chapter.groups.map((group) => ({ id: group.id, name: group.title, chapterTitle: chapter.title, page: groupPages.get(group.id) })))
  .filter((entry) => entry.page !== undefined);
const indexNameCounts = new Map();
for (const entry of rawIndexEntries) indexNameCounts.set(entry.name, (indexNameCounts.get(entry.name) || 0) + 1);
const indexEntries = rawIndexEntries
  .map((entry) => ({
    id: entry.id,
    name: indexNameCounts.get(entry.name) > 1 ? entry.name + " (" + entry.chapterTitle + ")" : entry.name,
    page: entry.page,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, data.locale));

let columns = null;
function indexPage(first) {
  newPage(s.indexPage);
  if (first) {
    const title = el("h2", "title", esc(s.index));
    title.id = "index";
    area.append(title);
    indexRow.querySelector(".at").textContent = pageNumber();
  }
  columns = el("div", "index");
  area.append(columns);
}
indexPage(true);
for (const entry of indexEntries) {
  const row = el("a", "", "<span>" + esc(entry.name) + "</span><span>" + entry.page + "</span>");
  row.href = "#group-" + entry.id;
  columns.append(row);
  if (!fits()) { row.remove(); indexPage(false); columns.append(row); }
}

finalizeDocument();
`;

export function renderPage({ chapters, counts, version, strings, language, htmlLang, locale, wordmark }) {
  const say = (key, values) => strings[key].replace(/\{(\w+)\}/g, (match, name) => (name in values ? values[name] : match));
  const coverHtml = `<div class="page cover"><div class="cover-inner"><img class="wordmark" src="${escape(wordmark)}" alt="layerling"><h1>${escape(strings.coverTitleStart)} <span>${escape(strings.coverTitleEnd)}</span></h1>
<p>${escape(strings.coverText)}</p>
<div class="chips"><span>${escape(say("version", { version }))}</span><span>${escape(say("settingsCount", { count: counts.settings }))}</span><span>${escape(say("toolsCount", { count: counts.tools }))}</span><span>${escape(say("shortcutsCount", { count: counts.shortcuts }))}</span></div></div></div>`;
  return renderCatalogueHtml({
    htmlLang,
    language,
    extraStyle: TOOLS_STYLE,
    coverHtml,
    data: { chapters, version, strings, locale },
    layoutScript: LAYOUT,
  });
}
