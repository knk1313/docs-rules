"use strict";
// FW-003 意味を担わない前置きと結びを使わない。
// 生成された文に多い定型の前置き・結び・文末の付け足しを、語の一覧で判定する。
// 削るか、何を言いたいかを書き直すかは文によって変わるため、直し方の候補は返さない。

const PHRASES = [
  "いかがでしたか",
  "いかがでしたでしょうか",
  "結論から言うと",
  "結論から言えば",
  "結論から言います",
  "と言っても過言ではない",
  "と言っても過言ではありません",
  "と言えるでしょう",
  "参考になれば幸いです",
  "お役に立てれば幸いです",
  "それでは見ていきましょう",
  "深掘りしていきます",
];
const PATTERN = new RegExp(PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g");

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const m of text.matchAll(PATTERN)) {
        report(node, new RuleError(`「${m[0]}」は意味を担わない定型の言い回し`, { padding: locator.range([m.index, m.index + m[0].length]) }));
      }
    },
  };
};
