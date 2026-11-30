"use strict";
// GRM-005 同じ助詞を一文の中で続けない。
// no-doubled-joshi が既定で見ない「の」の連続のうち、「の」で3つ以上つないだ名詞の並び（「本年の当課の取組の中心」）を判定する。
// つなぐ語は、漢字、片仮名、英数字だけでできた語とみなす。平仮名の語（「この」「その」「こと」）は語として数えないため、
// 「この画面の設定の項目」は「画面の設定の項目」の2つとして数え、指摘しない。
// 言い換えは文によって変わるため、直し方の候補は返さない。

const { patternRule } = require("../lib/rule-helpers.js");

const WORD = "[\\u3400-\\u9fff々〆ヵヶァ-ヺーA-Za-z0-9０-９Ａ-Ｚａ-ｚ]+";

module.exports = patternRule({
  pattern: new RegExp(`(?:${WORD}の){3,}${WORD}`, "gu"),
  message: (m) => `「${m[0]}」は「の」を${m[0].split("の").length - 1}つ続けている`,
});
