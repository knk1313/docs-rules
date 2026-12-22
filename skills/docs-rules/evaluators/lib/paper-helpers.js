"use strict";
// 論文だけに適用するルール（pck-*.js）が共通で使う部品。図表とキャプションの組、章、参考文献の一覧を取り出す。

const { textOf } = require("./rule-helpers.js");

// 図表の番号（「1」「3.1」「2-1」、付録の「A1」「A.1」）
const NUMBER = "(?:[A-Z][.-]?)?[0-9]+(?:[.-][0-9]+)*";
// 「図1：概要」「図1 概要」の形だけをキャプションとみなす。「図1に示す」で始まる段落は本文である
const CAPTION = new RegExp(`^\\s*(図|表)\\s*(${NUMBER})(?:[：:．.。\\s]|$)`);

const REFERENCES_HEADING = /^(?:参考文献|引用文献|文献|references|bibliography)$/i;

/** 見出しの文言から、先頭の章番号（「3.」「3.1」「第3章」）を除く。 */
function headingText(node) {
  return textOf(node).trim().replace(/^(?:第?[0-9０-９]+(?:[.．][0-9０-９]+)*[章節.．]?)\s*/, "").trim();
}

/** 見出しの文言が pattern に合う節を探し、見出しと中身（同じ深さ以上の次の見出しの手前まで）を返す。 */
function findSections(document, pattern) {
  const blocks = document.children;
  const sections = [];
  blocks.forEach((block, i) => {
    if (block.type !== "Header" || !pattern.test(headingText(block))) return;
    let end = i + 1;
    while (end < blocks.length && !(blocks[end].type === "Header" && blocks[end].depth <= block.depth)) end += 1;
    sections.push({ heading: block, blocks: blocks.slice(i + 1, end) });
  });
  return sections;
}

/** 参考文献の節の中にあるブロックの集まりを返す。 */
function referenceBlocks(document) {
  return new Set(findSections(document, REFERENCES_HEADING).flatMap((s) => s.blocks));
}

/** ブロックが図（画像だけの段落か、mermaidのコードブロック）かを見る。画像と同じ段落にキャプションがあるものも図とする。 */
function isFigure(block) {
  if (!block) return false;
  if (block.type === "CodeBlock") return block.lang === "mermaid";
  if (block.type !== "Paragraph" || !block.children.some((c) => c.type === "Image")) return false;
  const text = textOf(block).trim();
  return text === "" || CAPTION.test(text);
}

/** 段落がキャプションなら { kind, number, node } を返す。 */
function captionOf(block, kind) {
  if (!block || block.type !== "Paragraph") return null;
  const m = textOf(block).match(CAPTION);
  return m && m[1] === kind ? { kind, number: m[2], node: block } : null;
}

/**
 * 図と表を文書の順に取り出し、隣のキャプションと組にする。
 * 返す値は { kind, node, caption, side } の配列。side は、キャプションが図表の上（"above"）か下（"below"）か。
 * 図が続けて並び、最後の図の下にだけキャプションがあるときは、並んだ図を一つの図とみなす。
 */
function collectFloats(document) {
  const blocks = document.children;
  const used = new Set();
  const floats = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const kind = blocks[i].type === "Table" ? "表" : isFigure(blocks[i]) ? "図" : null;
    if (!kind) continue;
    const first = i;
    if (kind === "図") while (!captionOf(blocks[i], "図") && isFigure(blocks[i + 1])) i += 1;
    const above = captionOf(blocks[first - 1], kind);
    const below = captionOf(blocks[i], kind) ?? captionOf(blocks[i + 1], kind);
    const freeAbove = above && !used.has(above.node) ? above : null;
    // 図は下、表は上のキャプションを先に見る
    const caption = kind === "図" ? (below ?? freeAbove) : (freeAbove ?? below);
    if (caption) used.add(caption.node);
    floats.push({ kind, node: blocks[first], caption, side: caption && caption === freeAbove ? "above" : "below" });
  }
  return floats;
}

/**
 * 参考文献の一覧を { number, text, node, offset } の配列で返す。offset は、node の先頭からの位置。
 * 「[1] 著者…」で始まる行と、番号付きの箇条書を読む。番号のない箇条書は number を null にする。
 */
function collectReferences(document, getSource) {
  const entries = [];
  for (const block of referenceBlocks(document)) {
    if (block.type === "Paragraph") {
      const source = getSource(block);
      const marks = [...source.matchAll(/^\s*\\?\[([0-9]+)\\?\]/gm)];
      marks.forEach((m, i) => {
        const text = source.slice(m.index + m[0].length, marks[i + 1]?.index ?? source.length);
        entries.push({ number: Number(m[1]), text, node: block, offset: m.index });
      });
    } else if (block.type === "List") {
      block.children.forEach((item, i) => {
        const text = getSource(item).replace(/^\s*(?:[-*+]|[0-9]+[.)])\s+/, "");
        const mark = text.match(/^\\?\[([0-9]+)\\?\]/);
        const number = mark ? Number(mark[1]) : block.ordered ? (block.start ?? 1) + i : null;
        entries.push({ number, text: mark ? text.slice(mark[0].length) : text, node: item, offset: 0 });
      });
    }
  }
  return entries;
}

/** 本文の文字列（Str）をたどる。skip が真を返したノードの中には入らない。 */
function walkStr(node, visit, skip = () => false) {
  if (skip(node)) return;
  if (node.type === "Str") visit(node);
  for (const child of node.children || []) walkStr(child, visit, skip);
}

/** 「1, 3-5」の並びを、番号の集まりにする。 */
function expandNumbers(text) {
  const numbers = new Set();
  for (const part of text.split(/[,、，]/)) {
    const [from, to = from] = part.split(/[-–〜～]/).map((n) => Number(n.trim()));
    // 範囲の書き間違いで、大量の番号を作らない
    if (to - from > 200) continue;
    for (let n = from; n <= to; n += 1) numbers.add(n);
  }
  return numbers;
}

/**
 * 表の列のうち、中身がすべて数値のものを { index, header, align, decimals } の配列で返す。
 * 「-」や空の欄は数えない。数値が2行に満たない列は、数値の列とみなさない。
 */
function numericColumns(table) {
  const [header, ...rows] = table.children;
  const columns = [];
  header.children.forEach((cell, index) => {
    const decimals = [];
    for (const row of rows) {
      const text = row.children[index] ? textOf(row.children[index]).trim() : "";
      if (/^(?:|[-–—−]|N\/A|なし)$/.test(text)) continue;
      const m = text.match(/^[+\-−]?[0-9][0-9,]*(?:\.([0-9]+))?\s*%?(?:\s*±\s*[0-9.]+)?[*†‡]*$/);
      if (!m) return;
      decimals.push(m[1]?.length ?? 0);
    }
    if (decimals.length >= 2) columns.push({ index, header: cell, align: table.align?.[index] ?? null, decimals });
  });
  return columns;
}

module.exports = {
  NUMBER,
  collectFloats,
  collectReferences,
  expandNumbers,
  findSections,
  isFigure,
  numericColumns,
  referenceBlocks,
  walkStr,
};
