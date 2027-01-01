"use strict";
// NOT-044 和文の中の括弧、コロン、セミコロンは、全角で書く。
// 半角の丸括弧は、開き括弧の直前か括弧の中に和文の文字があるものを、対にして指摘する。
// 「Node.js (v18)」「f(x)を求める」のような欧文の中の括弧は指摘しない。
// 中にリンクやコードがあっても、段落の中で対にする。相手の括弧が段落にないものは、隣に和文の文字があるものを指摘する。
// 中が1字の括弧（「Ⅱ5ウ(イ)」「句点(。)」）は、項目番号や記号の書き方のため指摘しない。
// コロンとセミコロンは、直前が和文の文字のもの（「項目:説明」「**項目**: 説明」）だけを指摘する。URLの中の記号は見ない。
// 引用ブロックの中の記号は、原文を変えないため指摘しない。英文の中の記号も指摘しない。

const { JAPANESE, OPAQUE, replaceRule } = require("../lib/rule-helpers.js");

const isJapanese = (text) => JAPANESE.test(text ?? "");

/**
 * 英文の中に和文の語を引いただけの文字列（「Write 「〜できる」 (例)」）かを見る。
 * かぎ括弧と丸括弧の中を除いた残りに、英字があって和文の文字がなければ、英文とみなす。
 */
function isEnglish(text) {
  const rest = text.replace(/「[^」]*」|[(（][^()（）]*[)）]/g, "");
  return /[A-Za-z]{2}/.test(rest) && !/[ぁ-んァ-ヶ㐀-鿿]/u.test(rest);
}

function findParentheses(text) {
  const out = [];
  const add = (index) => out.push({ index, length: 1, to: text[index] === "(" ? "（" : "）" });
  const stack = [];
  const unpaired = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "(" || text[i] === "（") {
      stack.push(i);
    } else if (text[i] === ")" || text[i] === "）") {
      if (stack.length === 0) {
        unpaired.push(i);
        continue;
      }
      const open = stack.pop();
      const inner = text.slice(open + 1, i);
      if (inner !== OPAQUE && [...inner].length === 1) continue;
      // 片方だけが全角の対は、半角の方を必ず指摘する
      const mixed = (text[open] === "（") !== (text[i] === "）");
      if (!mixed && !isJapanese(text[open - 1]) && !isJapanese(inner)) continue;
      if (text[open] === "(") add(open);
      if (text[i] === ")") add(i);
    }
  }
  for (const i of [...unpaired, ...stack]) {
    if ("()".includes(text[i]) && (isJapanese(text[i - 1]) || isJapanese(text[i + 1]))) add(i);
  }
  return out;
}

function findColons(text) {
  return [...text.matchAll(/[:;]/g)]
    .filter((m) => isJapanese(text[m.index - 1]))
    .map((m) => ({ index: m.index, length: 1, to: m[0] === ":" ? "：" : "；" }));
}

module.exports = replaceRule({
  find: (text) =>
    isEnglish(text) ? [] : [...findParentheses(text), ...findColons(text)].sort((a, b) => a.index - b.index),
  outside: ["BlockQuote"],
});
