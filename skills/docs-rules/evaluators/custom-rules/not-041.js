"use strict";
// NOT-041 外来語の語末の長音を、文書の中でそろえる。
// 文書の中に、片仮名の語が語末の「ー」のある形とない形（「サーバー」と「サーバ」）の両方で出てきたら、ない形を指摘し、「ー」を足す候補を返す。
// 片仮名が続く部分を1語とみなすため、「サーバーレス」は「サーバー」と別の語として数える。
// 語末の「ー」がない形は、3字以上のもの（「サーバ」）だけを見る。2字の語（「バー」と「バ」）は別の語であることが多いため除く。

const { fixable } = require("../lib/rule-helpers.js");

const KATAKANA_WORD = /[ァ-ヺ][ァ-ヺー]*/g;

module.exports = fixable(reporter);

function reporter(context) {
  const { Syntax, RuleError, report, getSource, fixer, locator } = context;
  // 語ごとの出現箇所（{ node, index }）
  const occurrences = new Map();
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const m of text.matchAll(KATAKANA_WORD)) {
        if (!occurrences.has(m[0])) occurrences.set(m[0], []);
        occurrences.get(m[0]).push({ node, index: m.index });
      }
    },
    [`${Syntax.Document}:exit`]() {
      for (const [word, places] of occurrences) {
        if (word.endsWith("ー") || word.length < 3) continue;
        if (!occurrences.has(word + "ー")) continue;
        for (const { node, index } of places) {
          report(
            node,
            new RuleError(`「${word}」と「${word}ー」が混ざっている`, {
              padding: locator.range([index, index + word.length]),
              fix: fixer.replaceTextRange([index, index + word.length], word + "ー"),
            })
          );
        }
      }
    },
  };
}
