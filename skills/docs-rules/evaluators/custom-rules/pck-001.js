"use strict";
// PCK-001 図表に、番号の付いたキャプションを付ける。
// 図（画像だけの段落、mermaidのコードブロック）と表の、すぐ上かすぐ下の段落が「図1：」「表1：」の形かを見る。
// 図のキャプションは下に置く。表は上に置く書式と下に置く書式があるため、どちらでも指摘しない。

const { collectFloats } = require("../lib/paper-helpers.js");

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Document](document) {
      for (const { kind, node, caption, side } of collectFloats(document)) {
        if (!caption) report(node, new RuleError(`${kind}に「${kind}1：」の形のキャプションがない`));
        else if (kind === "図" && side === "above") report(caption.node, new RuleError("図のキャプションは、図の下に置く"));
      }
    },
  };
};
