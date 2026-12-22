"use strict";
// PCK-010 提案手法の章に、図を入れる。
// 見出しが「提案手法」「提案モデル」などの章に、画像かmermaidのコードブロックが一つもないものを指摘する。
// 図が手法の概要を示しているかは見分けられない。章のない文書は見ない。

const { findSections, isFigure } = require("../lib/paper-helpers.js");

const HEADING = /^提案(?:手法|方法|モデル|システム)$/;

/** ノードの中に画像があるかを見る。 */
function hasImage(node) {
  return node.type === "Image" || (node.children || []).some(hasImage);
}

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Document](document) {
      for (const { heading, blocks } of findSections(document, HEADING)) {
        if (!blocks.some((b) => isFigure(b) || hasImage(b))) report(heading, new RuleError("提案手法の章に図がない。手法の概要図を入れる"));
      }
    },
  };
};
