"use strict";
// PCK-004 4桁以上の数値は、3桁ごとにカンマで区切る。
// 英字や記号に続く数字（「GPT4096」「arXiv:2301」「2024-01」）、数式（$〜$）、リンクの文言、参考文献の節は見ない。
// 引用ブロックの中は、原文を変えないため見ない。
// 1800〜2099は年とみなし、直後に数える語（「件」「語」など）があるときだけ指摘する。

const { fixable } = require("../lib/rule-helpers.js");
const { referenceBlocks, walkStr } = require("../lib/paper-helpers.js");

const TARGET = /(?<![0-9.,A-Za-z_:/#\-–])[1-9][0-9]{3,}(?![0-9]|,[0-9]|[-–_:/]|年)/g;
const COUNTER = /^\s*(?:[件人語文個回枚点組種秒円字次倍行列]|単語|事例|エポック|ステップ|トークン)/;

module.exports = fixable(reporter);

function reporter(context) {
  const { Syntax, RuleError, report, getSource, fixer, locator } = context;
  return {
    [Syntax.Document](document) {
      const references = referenceBlocks(document);
      walkStr(
        document,
        (node) => {
          const text = getSource(node);
          for (const m of text.matchAll(TARGET)) {
            const end = m.index + m[0].length;
            const number = Number(m[0]);
            if (number >= 1800 && number <= 2099 && !COUNTER.test(text.slice(end))) continue;
            // 前にある「$」が奇数個なら、数式の中である
            if ((text.slice(0, m.index).match(/\$/g) ?? []).length % 2 === 1) continue;
            const to = m[0].replace(/\B(?=(?:[0-9]{3})+$)/g, ",");
            const range = [m.index, end];
            report(node, new RuleError(`「${m[0]}」は「${to}」と書く`, { padding: locator.range(range), fix: fixer.replaceTextRange(range, to) }));
          }
        },
        (node) => references.has(node) || node.type === Syntax.Link || node.type === Syntax.BlockQuote
      );
    },
  };
}
