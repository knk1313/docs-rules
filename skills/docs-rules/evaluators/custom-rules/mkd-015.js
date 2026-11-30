"use strict";
// MKD-015 段落を、太字のラベルとコロンで始めない。
// 段落の最初の子が強調で、その直後か強調の末尾に「：」「:」があるもの（「**結論**：」「**結論：**」）を判定する。
// 箇条書の項目（「- **用語**：説明」）は、用語と説明の一覧として使われるため判定しない。引用の中の段落は判定する。
// ラベルを見出しにするか、文に組み込むかは文書によって変わるため、直し方の候補は返さない。

const COLON = /^[：:]/;
const COLON_END = /[：:]$/;

/** 子ノードから、表示される文言を取り出す。 */
function textOf(node) {
  if (typeof node.value === "string") return node.value;
  return (node.children || []).map(textOf).join("");
}

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;

  function check(paragraph) {
    const [first, second] = paragraph.children || [];
    if (!first || first.type !== Syntax.Strong) return;
    const label = textOf(first);
    const colonAfter = second && second.type === Syntax.Str && COLON.test(second.value);
    if (colonAfter || COLON_END.test(label)) {
      report(paragraph, new RuleError(`太字のラベル「${label.replace(COLON_END, "")}」とコロンで始めない`));
    }
  }

  /** 段落を探す。箇条書の項目の中には入らない。 */
  function visit(node) {
    for (const child of node.children || []) {
      if (child.type === Syntax.ListItem) continue;
      if (child.type === Syntax.Paragraph) check(child);
      else visit(child);
    }
  }

  return {
    [Syntax.Document](node) {
      visit(node);
    },
  };
};
