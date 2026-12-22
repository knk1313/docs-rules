"use strict";
// PCK-006 表の同じ列の数値は、小数点以下の桁数をそろえる。
// 中身がすべて数値の列（lib/paper-helpers.jsのnumericColumns）で、小数点以下の桁数を比べる。
// 行ごとに違う指標を並べた表では、桁数が違ってよいことがある。

const { textOf } = require("../lib/rule-helpers.js");
const { numericColumns } = require("../lib/paper-helpers.js");

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Table](table) {
      for (const { index, header, decimals } of numericColumns(table)) {
        const kinds = [...new Set(decimals)].sort((a, b) => a - b);
        if (kinds.length < 2) continue;
        const name = textOf(header).trim();
        report(name ? header : table, new RuleError(`${index + 1}列目${name ? `「${name}」` : ""}の小数点以下の桁数が、${kinds.join("桁と")}桁で混ざっている`));
      }
    },
  };
};
