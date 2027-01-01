"use strict";
// NOT-003 「！」「？」は、和文の中では全角で書く。
// 直前が和文の文字の半角の「!」「?」と、1字にまとめた「‼」「⁉」「⁈」「⁇」を指摘し、全角に直す候補を返す。
// 直前が欧文のもの（「Yahoo!ニュース」「What?」）と、「!=」のような演算子、URLの中の記号は指摘しない。
// 引用ブロックの中の記号は、原文を変えないため指摘しない。記号そのものを指す「!」も指摘しない。

const { JAPANESE, isQuotedSymbol, replaceRule } = require("../lib/rule-helpers.js");

const FULL = { "!": "！", "?": "？", "‼": "！！", "⁉": "！？", "⁈": "？！", "⁇": "？？" };
const HALF_RUN = new RegExp(`(?<=${JAPANESE.source})[!?]+(?!=)`, "gu");

module.exports = replaceRule({
  find: (text) =>
    [...text.matchAll(HALF_RUN), ...text.matchAll(/[‼⁉⁈⁇]/g)]
      .filter((m) => !isQuotedSymbol(text, m.index, m[0].length))
      .map((m) => ({
        index: m.index,
        length: m[0].length,
        to: [...m[0]].map((ch) => FULL[ch]).join(""),
      })),
  outside: ["BlockQuote"],
});
