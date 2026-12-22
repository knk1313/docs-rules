"use strict";
// PCK-008 本文の引用番号と、参考文献の一覧を対応させる。
// 本文の「[1]」「[1, 3]」「[2-4]」と、参考文献の節にある番号を突き合わせ、一覧にない番号と、引用していない文献を指摘する。
// 参考文献の節がない文書（文献をbibファイルで管理するものなど）と、番号で引用していない文書は見ない。
// 0を含む括弧（「[0, 1]」）は、数値の範囲とみなす。

const { collectReferences, expandNumbers, referenceBlocks, walkStr } = require("../lib/paper-helpers.js");

const CITATION = /\\?\[([0-9]+(?:\s*[,、，\-–〜～]\s*[0-9]+)*)\\?\]/g;

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Document](document) {
      const entries = collectReferences(document, getSource).filter((e) => e.number !== null);
      if (entries.length === 0) return;
      const listed = new Set(entries.map((e) => e.number));
      const cited = new Set();
      const references = referenceBlocks(document);

      walkStr(
        document,
        (node) => {
          for (const m of getSource(node).matchAll(CITATION)) {
            const numbers = expandNumbers(m[1]);
            if (numbers.has(0)) continue;
            for (const n of numbers) cited.add(n);
            const missing = [...numbers].filter((n) => !listed.has(n));
            if (missing.length === 0) continue;
            const range = [m.index, m.index + m[0].length];
            report(node, new RuleError(`引用した${missing.map((n) => `[${n}]`).join("")}が、参考文献の一覧にない`, { padding: locator.range(range) }));
          }
        },
        (node) => references.has(node)
      );

      if (cited.size === 0) return;
      for (const { number, node, offset } of entries) {
        if (!cited.has(number)) report(node, new RuleError(`参考文献の[${number}]を、本文で引用していない`, { padding: locator.at(offset) }));
      }
    },
  };
};
