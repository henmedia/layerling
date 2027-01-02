/**
 * Shared A4 HTML/CSS layout primitives for layerling's printable PDF catalogues
 * (`scripts/shape-catalogue/` and `scripts/tools-catalogue/`).
 */

export const escape = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const BASE_STYLE = `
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
h2.title { margin: 0 0 4mm; font-size: 22pt; letter-spacing: -0.01em; }
.lead { margin: 0 0 4mm; font-size: 10pt; line-height: 1.5; color: #6f5c48; }
.card { margin: 0 0 3mm; padding: 3.2mm 4mm; border: 0.6pt solid #ede4d4; border-radius: 2.5mm; background: #fbf8f0; font-size: 9.2pt; line-height: 1.45; }
.card b { display: block; margin-bottom: 0.6mm; font-size: 10pt; }
.toc { display: flex; align-items: baseline; gap: 3mm; padding: 2.1mm 0; border-bottom: 0.6pt solid #ede4d4; font-size: 11pt; }
.toc .no { width: 8mm; font-weight: 700; color: #965204; }
.toc .count { margin-inline-start: auto; font-size: 8.5pt; color: #6f5c48; }
.toc .at { width: 10mm; text-align: end; font-weight: 700; }
.section-head { margin: 0 0 4mm; padding: 3mm 4mm; border-radius: 2.5mm; background: #f6ecd9; display: flex; justify-content: space-between; align-items: baseline; }
.section-head h2 { margin: 0; font-size: 16pt; }
.section-head span { font-size: 8.5pt; color: #965204; font-weight: 700; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 7.7pt; line-height: 1.32; }
th { text-align: start; font-size: 6.6pt; letter-spacing: 0.07em; text-transform: uppercase; color: #6f5c48; border-bottom: 0.6pt solid #cbbfa8; padding: 0.8mm 1.5mm; }
td { vertical-align: top; padding: 0.9mm 1.5mm; border-bottom: 0.4pt solid #f1eadc; overflow-wrap: anywhere; }
td.name { font-weight: 700; }
td.hint { color: #6f5c48; }
tr.when td { background: #f3ece0; font-weight: 700; color: #965204; font-size: 7.3pt; }
.typed { color: #965204; font-weight: 700; }
.index { column-count: 3; column-gap: 7mm; }
.index a { display: flex; justify-content: space-between; gap: 2mm; padding: 0.4mm 0; border-bottom: 0.4pt solid #f1eadc; font-size: 7.6pt; break-inside: avoid; }
bdi { unicode-bidi: isolate; }
`;

/** Letters that join or have no spaces take no letter spacing; each script names the Windows fonts it is set in. */
export const SCRIPT_FONTS = {
  ar: '"Segoe UI", "Arial"', he: '"Segoe UI", "Arial"', th: '"Leelawadee UI", "Segoe UI"',
  ja: '"Yu Gothic UI", "Meiryo", "Segoe UI"', ko: '"Malgun Gothic", "Segoe UI"',
  "zh-cn": '"Microsoft YaHei UI", "Segoe UI"', "zh-tw": '"Microsoft JhengHei UI", "Segoe UI"',
};

export const scriptStyle = (language) => SCRIPT_FONTS[language]
  ? `html, body { font-family: ${SCRIPT_FONTS[language]}, sans-serif; } .cover h1, h2.title, th { letter-spacing: 0; }`
  : "";

export const RIGHT_TO_LEFT = new Set(["ar", "he"]);

/** Client-side pagination helpers shared by the catalogue HTML documents. */
export const SHARED_LAYOUT_HELPERS = `
const data = JSON.parse(document.getElementById("data").textContent);
const el = (tag, className, html) => { const node = document.createElement(tag); if (className) node.className = className; if (html !== undefined) node.innerHTML = html; return node; };
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isRtl = document.documentElement.dir === "rtl";
// Isolate inline LTR formulas, extensions, fraction+unit values, degree ranges, multipliers and shortcuts inside RTL prose.
const RTL_LTR_TOKEN = /(^|\\s)(\\.[a-zA-Z][a-zA-Z0-9]{1,5}\\b)|(\\([^()\\s]*\\d[^()\\s]*[+\\-*/][^()\\s]*\\)(?:[+\\-*/]\\d+(?:[.,]\\d+)?)*|\\b\\d+\\/\\d+\\s+(?:in|ft|mm|cm|m)\\b|\\b\\d+(?:[.,]\\d+)?°(?:\\s*\\/\\s*\\d+(?:[.,]\\d+)?°)+|(?:(?:Ctrl|Shift|Alt)\\s+)?\\d+(?:[.,]\\d+)?×|\\b(?:Ctrl|Shift|Alt)(?:\\+(?:Ctrl|Shift|Alt))*\\+[A-Za-z0-9]+\\b)/g;
const escProse = (text) => {
  const safe = esc(text);
  if (!isRtl) return safe;
  return safe.replace(RTL_LTR_TOKEN, (match, lead, ext, token) =>
    ext ? lead + '<bdi dir="ltr">' + ext + "</bdi>" : '<bdi dir="ltr">' + token + "</bdi>"
  );
};
const s = data.strings;
const say = (key, values = {}) => s[key].replace(/\\{(\\w+)\\}/g, (match, name) => (name in values ? values[name] : match));
const hasCover = Boolean(document.querySelector(".page.cover"));
const pages = [];
let area = null;
function newPage(label) {
  const page = el("div", "page");
  area = el("div", "area");
  page.append(area);
  const number = pages.length + (hasCover ? 2 : 1);
  page.append(el("div", "foot", "<span><bdi>layerling " + esc(data.version) + "</bdi> · " + esc(s.title) + "</span><span>" + esc(label || "") + " · " + number + "</span>"));
  document.body.append(page);
  pages.push(page);
  return number;
}
const fits = () => area.scrollHeight <= area.clientHeight + 0.5;
const pageNumber = () => document.querySelectorAll(".page").length;
const isolated = (text, kind) => '<bdi' + (kind === "number" || kind === "ltr" ? ' dir="ltr"' : "") + ">" + esc(text) + "</bdi>";
function renderHowToPages() {
  const start = () => newPage(s.howToPage);
  start();
  area.append(el("h2", "title", esc(s.howToTitle)));
  area.append(el("p", "lead", esc(say("howToLead", { version: data.version }))));
  for (const [head, body] of s.howTo) {
    const card = el("div", "card", "<b>" + esc(head) + "</b>" + escProse(body));
    area.append(card);
    if (!fits()) { card.remove(); start(); area.append(card); }
  }
}
function finalizeDocument() {
  const tooFull = pages.filter((page) => { const node = page.querySelector(".area"); return node.scrollHeight > node.clientHeight + 0.5; }).map((page) => page.querySelector(".foot").textContent).join("; ") || "0";
  document.title = "layerling " + data.version + " · " + s.title;
  document.body.dataset.overflow = String(tooFull);
  document.body.dataset.pages = String(pages.length + (hasCover ? 1 : 0));
}
`;

export function renderCatalogueHtml({ htmlLang, language, extraStyle = "", coverHtml, data, layoutScript }) {
  const payload = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!doctype html><html lang="${htmlLang}" dir="${RIGHT_TO_LEFT.has(language) ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>layerling</title><style>${BASE_STYLE}${extraStyle}${scriptStyle(language)}</style></head><body>
${coverHtml}
<script type="application/json" id="data">${payload}</script>
<script>window.addEventListener("load", () => {${SHARED_LAYOUT_HELPERS}${layoutScript}});</script>
</body></html>`;
}
