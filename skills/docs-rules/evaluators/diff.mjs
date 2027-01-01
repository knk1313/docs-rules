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

// 否定の語幹の最後の字を、活用の「ア段」にそろえる対応。「読み（ません）」「読ま（ない）」、「せ（ず）」「し（ない）」を同じ語と数えるため
const NEGATION_STEM = { い: "わ", き: "か", ぎ: "が", し: "さ", せ: "さ", ち: "た", に: "な", び: "ば", み: "ま", り: "ら" };

/**
 * 種類ごとの、語の取り出し方。pattern で正規化した1行から語を取り出し、map で語の形をそろえる。
 * key は、同じ語かを比べるときの形を返す（省略すると語そのもの）。出力の語には使わない。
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
    // 「1,000」「3.5」「20%」を1語にする。桁区切りの「,」は消して比べる。
    // 符号、「万」などの桁、前の「約」「最大」、後ろの「以上」「未満」などが落ちても意味が変わるため、数と合わせて1語にする。
    // 「1-3」「1月-3月」の「-」は範囲なので、近くに数字がある「-」は符号に数えない。「契約10件」の「約」も数えない
    pattern:
      /(?:(?:(?<![一-龯])約|最大|最低|平均)\s?)?(?:(?<![A-Za-z\u00A0]|\d[^\s\dはがでとのに、]{0,3})[-−])?\d+(?:,\d{3})*(?:\.\d+)?(?:%|\s?[千百]?[万億兆]|\s?[千百])?(?:\s?[^\s\d、。,.:;()（）「」|]{0,3}?\s?(?:以上|以下|未満|以内))?/g,
    map: (m) => m.replace(/[,\s]/g, "").replace("−", "-"),
    // 単位は比べない（「10人以上」と「10名以上」）
    key: (word) => word.replace(/(?<=\d%?[千百万億兆]*)[^\d%.千百万億兆]*(?=以上|以下|未満|以内)/, ""),
  },
  {
    name: "否定",
    // 否定の形の前の2字を語幹として残し、「しません」と「しない」、「しなかった」を同じ語にする。
    // 「ありません」は「ない」の敬体なので、「あり」を語幹に入れない。「必ず」「はず」「まず」の「ず」は否定に数えない
    pattern:
      /([一-龯々ぁ-んァ-ヺー]{0,2}?)(?:(?:あり)?ません(?:でした)?|ないで|なかった|なくて|なければ|ない|なく|(?<!必|は|(?<![一-龯々])ま)ず(?=[、。にとも]))/g,
    map: (m, stem) => `${stem}ない`,
    key: (word) => word.replace(/.(?=ない$)/, (c) => NEGATION_STEM[c] ?? c),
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

/** 文書から、種類ごとに { 比べる形: { word: 語, lines: [行番号...] } } を作る。 */
function collect(source) {
  const result = CATEGORIES.map(() => new Map());
  source.split(/\r?\n/).forEach((raw, i) => {
    let line = normalize(raw);
    CATEGORIES.forEach((category, c) => {
      for (const m of line.matchAll(category.pattern)) {
        const word = category.map ? category.map(m[0], m[1] ?? "") : m[0];
        const key = category.key ? category.key(word) : word;
        if (!result[c].has(key)) result[c].set(key, { word, lines: [] });
        result[c].get(key).lines.push(i + 1);
      }
      // 改行しないスペースに置き換え、「1月5日-7日」の「-」が符号に見えないようにする
      if (category.consume) line = line.replace(category.pattern, "\u00A0");
    });
  });
  return result;
}

/** 直す前と後の語の数を比べ、減った語と増えた語を返す。 */
function compare(before, after) {
  const removed = [];
  const added = [];
  for (const [key, { word, lines }] of before) {
    const n = after.get(key)?.lines.length ?? 0;
    if (lines.length > n) removed.push({ word, count: lines.length - n, lines_before: lines });
  }
  for (const [key, { word, lines }] of after) {
    const n = before.get(key)?.lines.length ?? 0;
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
