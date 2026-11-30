"use strict";
// GRM-006 二重否定を使わない。
// no-double-negative-ja が拾わない「〜ないとは言えない」「〜ないとも限らない」を判定する（#67）。
// 肯定の形への言い換えは文によって変わるため、直し方の候補は返さない。

const { patternRule } = require("../lib/rule-helpers.js");

module.exports = patternRule({
  pattern: /ない(?:とは(?:言え|いえ)|とも限ら)ない/g,
  message: (m) => `「${m[0]}」は二重否定`,
});
