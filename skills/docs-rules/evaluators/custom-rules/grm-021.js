"use strict";
// GRM-021 「させていただく」を使わない。
// 「（さ）せていただく」「（さ）せて頂く」の活用形を判定する。
// 「〜します」「〜いたします」のどちらに直すかは文によって変わるため、直し方の候補は返さない。

const PATTERN = /さ?せて(?:いただ|頂)(?:く|き|け|い|か|こ)/g;

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const m of text.matchAll(PATTERN)) {
        report(node, new RuleError(`「${m[0]}」は「〜します」「〜いたします」で書く`, { padding: locator.range([m.index, m.index + m[0].length]) }));
      }
    },
  };
};
