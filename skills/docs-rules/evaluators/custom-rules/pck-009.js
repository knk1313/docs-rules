"use strict";
// PCK-009 参考文献の各項目に、出版年とページを書く。
// 参考文献の節の各項目に、4桁の年と、ページ（「pp. 1-8」「1–8」「8ページ」など）があるかを見る。
// ページは、ないのが普通の文献（ウェブページ、arXiv、DOIだけの文献、書籍）では見ない。
// 著者、題目、論文誌の名前は、形が決まらず機械で見分けられないため見ない。

const { collectReferences } = require("../lib/paper-helpers.js");

const YEAR = /(?<![0-9])(?:1[89]|20)[0-9]{2}(?![0-9])/;
const PAGES = /\bpp?\.\s*[0-9]|[0-9]\s*(?:ページ|頁)|[0-9]\s*[-–—〜～]+\s*[0-9]/;
const NO_PAGES = /https?:|arxiv|doi|出版|書店|書房|press\b/i;

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Document](document) {
      for (const { text, node, offset } of collectReferences(document, getSource)) {
        // URLやarXivの番号の数字を、年と読み間違えない
        const body = text.replace(/https?:\S+|arxiv:\s*\S+/gi, "");
        const missing = [];
        if (!YEAR.test(body)) missing.push("出版年");
        if (!PAGES.test(body) && !NO_PAGES.test(text)) missing.push("ページ");
        if (missing.length > 0) report(node, new RuleError(`参考文献の項目に、${missing.join("と")}がない`, { padding: locator.at(offset) }));
      }
    },
  };
};
