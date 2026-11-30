"use strict";
// NOT-038 全角のダッシュと罫線で文をつながない。
// 本文の「—」（U+2014）、「―」（U+2015）、「─」（U+2500）、「━」（U+2501）を判定する。
// 読点・括弧・助詞のどれでつなぐかは文によって変わるため、直し方の候補は返さない。

const { patternRule } = require("../lib/rule-helpers.js");

module.exports = patternRule({
  pattern: /[—―─━]+/g,
  message: (m) => `「${m[0]}」で文をつながない`,
});
