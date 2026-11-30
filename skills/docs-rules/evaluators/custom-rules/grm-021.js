"use strict";
// GRM-021 「させていただく」を使わない。
// 「（さ）せていただく」「（さ）せて頂く」の活用形を判定する。
// 「〜します」「〜いたします」のどちらに直すかは文によって変わるため、直し方の候補は返さない。

const { patternRule } = require("../lib/rule-helpers.js");

module.exports = patternRule({
  pattern: /さ?せて(?:いただ|頂)(?:く|き|け|い|か|こ)/g,
  message: (m) => `「${m[0]}」は「〜します」「〜いたします」で書く`,
});
