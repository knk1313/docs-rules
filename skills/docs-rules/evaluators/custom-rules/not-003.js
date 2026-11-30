"use strict";
// NOT-003 「！」「？」を使わない。
// no-exclamation-question-mark が拾わない「‼」「⁉」「⁈」「⁇」を判定する。
// 段落の途中にあるものも指摘する。問いかけを「〜か。」で書くか、符号を消すかは文によって変わるため、直し方の候補は返さない。

const { patternRule } = require("../lib/rule-helpers.js");

module.exports = patternRule({
  pattern: /[‼⁉⁈⁇]/g,
  message: (m) => `「${m[0]}」を使わない`,
});
