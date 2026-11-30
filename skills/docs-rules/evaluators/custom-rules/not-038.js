"use strict";
// NOT-038 全角のダッシュと罫線で文をつながない。
// 本文の「—」（U+2014）、「―」（U+2015）、「─」（U+2500）、「━」（U+2501）を判定する。
// コードブロックとインラインのコードは見ない（textlintのStrに入らないため）。
// 読点・括弧・助詞のどれでつなぐかは文によって変わるため、直し方の候補は返さない。

const PATTERN = /[—―─━]+/g;

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const m of text.matchAll(PATTERN)) {
        report(node, new RuleError(`「${m[0]}」で文をつながない`, { padding: locator.range([m.index, m.index + m[0].length]) }));
      }
    },
  };
};
