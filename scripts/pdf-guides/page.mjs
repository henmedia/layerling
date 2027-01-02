/**
 * Renders any of the 5 compact printable PDF guides (`cheatsheet`, `3dprint`, `sketch`,
 * `quickstart`, `hardware`) as a self-paginating A4 HTML document in layerling's visual style.
 * Unlike the big catalogues, page 1 starts with a compact header banner so 2-page sheets print
 * front-and-back on a single piece of paper.
 */
import { escape, RIGHT_TO_LEFT, renderCatalogueHtml } from "../catalogue-print/layout.mjs";

export { RIGHT_TO_LEFT };

const GUIDE_STYLE = `
.guide-banner { margin: 0 0 3.5mm; padding: 4mm 5mm; border-radius: 2.5mm; background: #fbf8f0; border: 0.7pt solid #ede4d4; display: flex; justify-content: space-between; align-items: flex-start; gap: 4mm; }
.guide-banner-main { flex: 1; min-width: 0; }
.guide-banner h1 { margin: 0 0 1mm; font-size: 17pt; line-height: 1.12; letter-spacing: -0.015em; color: #231a11; }
.guide-banner p { margin: 0; font-size: 8.5pt; line-height: 1.38; color: #6f5c48; }
.guide-banner-meta { display: flex; flex-direction: column; align-items: flex-end; gap: 1.5mm; flex-shrink: 0; }
.guide-banner img.wordmark { height: 7.5mm; display: block; }
.guide-badges { display: flex; flex-wrap: wrap; gap: 1.5mm; justify-content: flex-end; }
.guide-badges span { padding: 0.7mm 2.4mm; border-radius: 99px; background: #f6ecd9; color: #965204; font-size: 7pt; font-weight: 700; }
.block-head { padding: 1.8mm 0 1mm; border-top: 1.3pt solid #965204; margin-top: 3mm; }
.block-head h3, .block-head .again { margin: 0; font-size: 10.5pt; font-weight: 700; color: #231a11; }
.cards-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.4mm; margin-bottom: 2mm; }
.cards-grid .mini-card { padding: 2.4mm 3mm; border: 0.6pt solid #ede4d4; border-radius: 2mm; background: #fbf8f0; font-size: 7.8pt; line-height: 1.36; }
.cards-grid .mini-card b { display: block; margin-bottom: 0.5mm; font-size: 8.4pt; color: #965204; }
.kbd { display: inline-block; padding: 0.25mm 1.2mm; border: 0.5pt solid #cbbfa8; border-radius: 1mm; background: #fbf8f0; font-family: "Consolas", "Segoe UI", monospace; font-size: 6.8pt; font-weight: 700; color: #231a11; }
.kbd-or { color: #6f5c48; font-size: 6.6pt; padding: 0 0.6mm; }
.cheat-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3.5mm; align-items: start; }
.cheat-col { display: flex; flex-direction: column; gap: 2.2mm; min-width: 0; }
.cheat-box { border: 0.6pt solid #ede4d4; border-radius: 2mm; overflow: hidden; }
.cheat-box h4 { margin: 0; padding: 1.2mm 2.4mm; background: #f6ecd9; color: #965204; font-size: 7.8pt; font-weight: 700; letter-spacing: 0.02em; }
.cheat-box table { font-size: 6.8pt; line-height: 1.24; }
.cheat-box td { padding: 0.55mm 1.6mm; border-bottom: 0.35pt solid #f1eadc; }
.cheat-box td:first-child { width: 38%; }
.cheat-box tr:last-child td { border-bottom: none; }
`;

const LAYOUT = `
const sayVer = (t) => t.replace(/\\{version\\}/g, data.version);

function renderBanner() {
  const badges = [sayVer(s.version), ...(data.badges || [])].filter(Boolean);
  const badgeHtml = badges.map((b) => "<span>" + esc(b) + "</span>").join("");
  return el("div", "guide-banner",
    '<div class="guide-banner-main"><h1>' + esc(data.title) + "</h1><p>" + esc(data.subtitle) + "</p></div>"
    + '<div class="guide-banner-meta"><img class="wordmark" src="' + esc(data.wordmark) + '" alt="layerling"><div class="guide-badges">' + badgeHtml + "</div></div>"
  );
}

function renderCell(cell) {
  if (cell.kind === "kbd" && cell.combos) {
    return "<td>" + cell.combos.map((c) => '<span class="kbd"><bdi dir="ltr">' + esc(c) + "</bdi></span>").join('<span class="kbd-or">' + esc(s.or) + "</span>") + "</td>";
  }
  const cls = cell.kind === "name" ? ' class="name"' : cell.kind === "hint" ? ' class="hint"' : "";
  const inner = cell.kind === "ltr" ? '<bdi dir="ltr">' + esc(cell.text || "") + "</bdi>" : escProse(cell.text || "");
  return "<td" + cls + ">" + inner + "</td>";
}

function blockHead(title, continued) {
  return el("div", "block-head", continued ? '<div class="again">' + esc(say("continued", { name: title })) + "</div>" : "<h3>" + esc(title) + "</h3>");
}

function makeTable(block) {
  const cols = block.widths.map((w) => '<col style="width:' + w + '">').join("");
  const ths = block.columns.map((c) => "<th>" + esc(c) + "</th>").join("");
  return el("table", "", "<colgroup>" + cols + "</colgroup><thead><tr>" + ths + "</tr></thead><tbody></tbody>");
}

newPage(data.title);
area.append(renderBanner());

for (const block of data.blocks) {
  if (block.kind === "shortcuts-2col") {
    let grid = el("div", "cheat-cols", '<div class="cheat-col"></div><div class="cheat-col"></div>');
    area.append(grid);
    let colIndex = 0;
    const targetCol = () => grid.children[colIndex];
    for (const group of block.groups) {
      const makeBox = (rows) => {
        const trs = rows.map((r) => {
          const keys = r.combos.map((c) => '<span class="kbd"><bdi dir="ltr">' + esc(c) + "</bdi></span>").join('<span class="kbd-or">' + esc(s.or) + "</span>");
          return "<tr><td>" + keys + "</td><td>" + escProse(r.label) + "</td></tr>";
        }).join("");
        return el("div", "cheat-box", "<h4>" + esc(group.title) + "</h4><table><tbody>" + trs + "</tbody></table>");
      };
      const startNewPageWith = (elBox) => {
        newPage(data.title);
        grid = el("div", "cheat-cols", '<div class="cheat-col"></div><div class="cheat-col"></div>');
        area.append(grid);
        colIndex = 0;
        targetCol().append(elBox);
      };
      const box = makeBox(group.rows);
      targetCol().append(box);
      if (!fits()) {
        box.remove();
        if (colIndex === 0) {
          colIndex = 1;
          targetCol().append(box);
          if (!fits()) {
            box.remove();
            startNewPageWith(box);
          }
        } else {
          startNewPageWith(box);
        }
      }
    }
    continue;
  }

  if (block.kind === "cards") {
    let bh = blockHead(block.title, false);
    let grid = el("div", "cards-grid", "");
    area.append(bh);
    area.append(grid);
    for (let i = 0; i < block.items.length; i += 2) {
      const pair = block.items.slice(i, i + 2).map(([h, b]) => el("div", "mini-card", "<b>" + esc(h) + "</b>" + escProse(b)));
      for (const card of pair) grid.append(card);
      if (!fits()) {
        for (const card of pair) card.remove();
        if (i === 0) { bh.remove(); grid.remove(); }
        newPage(data.title);
        bh = blockHead(block.title, i > 0);
        grid = el("div", "cards-grid", "");
        area.append(bh);
        area.append(grid);
        for (const card of pair) grid.append(card);
      }
    }
    continue;
  }

  if (block.kind === "table") {
    let bh = blockHead(block.title, false);
    let tbl = makeTable(block);
    const startRows = block.rows.slice(0, 3);
    area.append(bh);
    area.append(tbl);
    for (const row of startRows) tbl.tBodies[0].append(el("tr", "", row.map(renderCell).join("")));
    if (!fits()) {
      bh.remove();
      tbl.remove();
      newPage(data.title);
      bh = blockHead(block.title, false);
      tbl = makeTable(block);
      area.append(bh);
      area.append(tbl);
      for (const row of startRows) tbl.tBodies[0].append(el("tr", "", row.map(renderCell).join("")));
    }
    for (const row of block.rows.slice(3)) {
      const tr = el("tr", "", row.map(renderCell).join(""));
      tbl.tBodies[0].append(tr);
      if (!fits()) {
        tr.remove();
        newPage(data.title);
        area.append(blockHead(block.title, true));
        tbl = makeTable(block);
        area.append(tbl);
        tbl.tBodies[0].append(el("tr", "", row.map(renderCell).join("")));
      }
    }
  }
}

finalizeDocument();
`;

export function renderGuidePage({ id, title, subtitle, badges, blocks, version, strings, language, htmlLang, locale, wordmark }) {
  return renderCatalogueHtml({
    htmlLang,
    language,
    extraStyle: GUIDE_STYLE,
    coverHtml: "",
    data: { id, title, subtitle, badges, blocks, version, strings, locale, wordmark },
    layoutScript: LAYOUT,
  });
}
