"use strict";
// custom-rules/の自前のtextlintルールが共通で使う部品。
// textlintは--rulesdirのディレクトリにある.jsをすべてルールとして読み込むため、部品はcustom-rules/の外に置く。

/** ノードとその子から、表示される文言を取り出す。 */
function textOf(node) {
  if (typeof node.value === "string") return node.value;
  return (node.children || []).map(textOf).join("");
}

/** 文字列を、正規表現の中でそのままの文字として扱える形にする。 */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 修正候補を返すルールの形にする。textlintは、修正候補を返すルールにlinterとfixerの両方を求める。 */
function fixable(reporter) {
  return { linter: reporter, fixer: reporter };
}

/**
 * 指定した種類のノード（"Header"、"List"など）の中にいるかを数える。
 * handlersをルールのハンドラーに混ぜ、inside()が真の間は、そのノードの中にいる。
 * textlintは子ノードを、親のノードと親の「:exit」の間にたどる。
 */
function trackInside(Syntax, types) {
  let depth = 0;
  const handlers = {};
  for (const type of types) {
    handlers[Syntax[type]] = () => {
      depth += 1;
    };
    handlers[`${Syntax[type]}:exit`] = () => {
      depth -= 1;
    };
  }
  return { handlers, inside: () => depth > 0 };
}

/**
 * 本文の文字列（Str）を正規表現で探し、当たった箇所をすべて指摘するルールを作る。直し方の候補は返さない。
 * - pattern：gフラグを付けた正規表現
 * - message(m)：当たった箇所の指摘の文言
 * - skip(m)：真を返した箇所は指摘しない（省略できる）
 * - outside：中を見ないノードの種類（省略できる。例：["Header"]）
 * コードブロックとインラインのコードは、textlintのStrに入らないため見ない。
 */
function patternRule({ pattern, message, skip, outside = [] }) {
  return function (context) {
    const { Syntax, RuleError, report, getSource, locator } = context;
    const tracker = trackInside(Syntax, outside);
    return {
      ...tracker.handlers,
      [Syntax.Str](node) {
        if (tracker.inside()) return;
        const text = getSource(node);
        for (const m of text.matchAll(pattern)) {
          if (skip && skip(m)) continue;
          report(node, new RuleError(message(m), { padding: locator.range([m.index, m.index + m[0].length]) }));
        }
      },
    };
  };
}

module.exports = { textOf, escapeRegExp, fixable, trackInside, patternRule };
