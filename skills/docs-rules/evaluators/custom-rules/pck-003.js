"use strict";
// PCK-003 図表の番号は、出てくる順に続けて付ける。
// 図と表を別に数え、前の番号の次でないもの（重複、飛び、逆順）を指摘する。
// 章だけの原稿があるため、最初の番号は1でなくてもよい。「3.1」「A1」のような番号は見ない。

const { collectFloats } = require("../lib/paper-helpers.js");

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Document](document) {
      const last = new Map();
      for (const { caption } of collectFloats(document)) {
        if (!caption || !/^[0-9]+$/.test(caption.number)) continue;
        const { kind, node } = caption;
        const number = Number(caption.number);
        const prev = last.get(kind);
        if (prev !== undefined && number !== prev + 1) {
          report(node, new RuleError(`「${kind}${prev}」の次が「${kind}${number}」になっている`));
        }
        last.set(kind, number);
      }
    },
  };
};
