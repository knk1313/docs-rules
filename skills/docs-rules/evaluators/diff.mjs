#!/usr/bin/env node
// 推敲の前後で、文書の意味に関わる語が変わっていないかを調べる。
//
// 使い方（リポジトリの直下から）:
//   node skills/docs-rules/evaluators/diff.mjs <直す前の文書> <直した後の文書>
//
// 次の5つの種類について、直す前と後で語を数え、増えた語と減った語を JSON で返す。
//   数値、日付と時刻、否定、確度（「必ず」「おそらく」など）、英字・コード・URL
// 表記のルールで変わる形（全角の数字と半角の数字、「ません」と「ない」など）は、同じ語として数える。
// 語の数だけを比べるため、どの文の語が変わったかまでは分からない。返した行番号を手がかりに、原文と見比べる。
// Node.js の標準モジュールだけで書く。
//
// 終了コード:
//   0 変わった語なし / 1 変わった語あり / 2 引数の誤り

import { existsSync, readFileSync, statSync } from "node:fs";

const EXIT_SAME = 0;
const EXIT_CHANGED = 1;
const EXIT_USAGE = 2;

/** 全角の英数字と記号を半角にする。表記のルール（NOT-015、NOT-002）で直る違いを、意味の変化として数えないため。 */
function normalize(text) {
  return text
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/，/g, ",")
    .replace(/．/g, ".")
    .replace(/：/g, ":")
    .replace(/％/g, "%");
}

// 確度を表す語。言い切りの強さを変える語で、推敲で消えたり足されたりすると、内容の確かさが変わる
const CERTAINTY_WORDS = [
  "必ず",
  "絶対",
  "常に",
  "確実",
  "きっと",
  "おそらく",
  "恐らく",
  "たぶん",
  "多分",
  "かもしれ",
  "可能性",
  "と思われ",
  "と考えられ",
  "はず",
  "らしい",
  "ようだ",
  "ようです",
  "でしょう",
  "だろう",
  "まれに",
  "ほぼ",
  "通常",
  "原則",
  "一部",
  "すべて",
  "全て",
];

/**
 * 種類ごとの、語の取り出し方。extract は正規化した1行を受け取り、語の配列を返す。
 * 日付と時刻は、数値より先に取り出して行から消す。日付の数字を、数値として二重に数えないため。
 */
const CATEGORIES = [
  {
    name: "日付と時刻",
    pattern: /\d{4}年\d{1,2}月\d{1,2}日|\d{1,2}月\d{1,2}日|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}:\d{2}(?::\d{2})?|[日月火水木金土]曜日?/g,
    consume: true,
  },
  {
    name: "数値",
    // 「1,000」「3.5」「20%」を1語にする。桁区切りの「,」は消して比べる
    pattern: /\d+(?:,\d{3})*(?:\.\d+)?%?/g,
    map: (m) => m.replace(/,/g, ""),
  },
  {
    name: "否定",
    // 否定の形の前の2字を語幹として残し、「しません」と「しない」、「しなかった」を同じ語にする
    pattern: /([一-龯々ぁ-んァ-ヺー]{0,2}?)(?:ないで|なかった|なくて|なければ|ません(?:でした)?|ない|なく|ず(?=[、。にとも]))/g,
    map: (m, stem) => `${stem}ない`,
  },
  {
    name: "確度",
    pattern: new RegExp(CERTAINTY_WORDS.join("|"), "g"),
  },
  {
    name: "英字・コード・URL",
    pattern: /https?:\/\/[^\s)）」>]+|`[^`]+`|[A-Za-z][A-Za-z0-9_.+#/-]*[A-Za-z0-9+#]/g,
  },
];

/** 文書から、種類ごとに { 語: [行番号...] } を作る。 */
function collect(source) {
  const result = CATEGORIES.map(() => new Map());
  source.split(/\r?\n/).forEach((raw, i) => {
    let line = normalize(raw);
    CATEGORIES.forEach((category, c) => {
      for (const m of line.matchAll(category.pattern)) {
        const word = category.map ? category.map(m[0], m[1] ?? "") : m[0];
        if (!result[c].has(word)) result[c].set(word, []);
        result[c].get(word).push(i + 1);
      }
      if (category.consume) line = line.replace(category.pattern, " ");
    });
  });
  return result;
}

/** 直す前と後の語の数を比べ、減った語と増えた語を返す。 */
function compare(before, after) {
  const removed = [];
  const added = [];
  for (const [word, lines] of before) {
    const n = (after.get(word) ?? []).length;
    if (lines.length > n) removed.push({ word, count: lines.length - n, lines_before: lines });
  }
  for (const [word, lines] of after) {
    const n = (before.get(word) ?? []).length;
    if (lines.length > n) added.push({ word, count: lines.length - n, lines_after: lines });
  }
  return { removed, added };
}

/** 文書を読む。読めないときは理由を返す。 */
function readDocument(arg) {
  if (!existsSync(arg)) return { error: `文書が見つからない: ${arg}` };
  if (!statSync(arg).isFile()) return { error: `文書のパスがファイルではない: ${arg}` };
  try {
    return { source: readFileSync(arg, "utf8") };
  } catch (e) {
    return { error: `文書を読めない: ${arg}（${e.code ?? e.message}）` };
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    process.stderr.write("使い方: node diff.mjs <直す前の文書> <直した後の文書>\n");
    return EXIT_SAME;
  }
  if (args.length !== 2 || args.some((a) => a.startsWith("-"))) {
    process.stderr.write("使い方: node diff.mjs <直す前の文書> <直した後の文書>\n");
    return EXIT_USAGE;
  }
  const docs = args.map(readDocument);
  const failed = docs.find((d) => d.error);
  if (failed) {
    process.stderr.write(`${failed.error}\n`);
    return EXIT_USAGE;
  }
  const [before, after] = docs.map((d) => collect(d.source));
  const changes = [];
  CATEGORIES.forEach((category, c) => {
    const { removed, added } = compare(before[c], after[c]);
    if (removed.length || added.length) changes.push({ category: category.name, removed, added });
  });
  process.stdout.write(`${JSON.stringify({ before: args[0], after: args[1], changes }, null, 2)}\n`);
  return changes.length > 0 ? EXIT_CHANGED : EXIT_SAME;
}

process.exitCode = main();
