"use strict";
// STR-001 見出しを「〜について」「〜に関して」で終えない。
// 見出しの文言の末尾を判定する。何を書いた節かは本文によって変わるため、直し方の候補は返さない。

const PATTERN = /(?:について|に関して|に関する件)$/;

/** 見出しの子ノードから、表示される文言を取り出す。 */
function textOf(node) {
  if (typeof node.value === "string") return node.value;
  return (node.children || []).map(textOf).join("");
}

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Header](node) {
      const text = textOf(node).trim();
      const m = text.match(PATTERN);
      if (m) report(node, new RuleError(`見出し「${text}」は「${m[0]}」で終わり、節の中身を示さない`));
    },
  };
};
