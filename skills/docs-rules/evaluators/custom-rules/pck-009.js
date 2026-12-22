"use strict";
// PCK-009 参考文献の各項目に、出版年とページを書く。
// 参考文献の節の各項目に、4桁の年と、ページ（「pp. 1-8」「1–8」「8ページ」など）があるかを見る。
// ページは、ないのが普通の文献（ウェブページ、arXiv、DOIだけの文献、書籍）では見ない。
// 著者、題目、論文誌の名前は、形が決まらず機械で見分けられないため見ない。

const { collectReferences, missingInReference } = require("../lib/paper-helpers.js");

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Document](document) {
      for (const { text, node, offset } of collectReferences(document, getSource)) {
        const missing = missingInReference(text);
        if (missing.length > 0) report(node, new RuleError(`参考文献の項目に、${missing.join("と")}がない`, { padding: locator.at(offset) }));
      }
    },
  };
};
