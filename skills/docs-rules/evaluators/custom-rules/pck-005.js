"use strict";
// PCK-005 表の数値の列は、右寄せにする。
// 中身がすべて数値の列（lib/paper-helpers.jsのnumericColumns）の、区切り行が「---:」かを見る。

const { textOf } = require("../lib/rule-helpers.js");
const { numericColumns } = require("../lib/paper-helpers.js");

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;
  return {
    [Syntax.Table](table) {
      for (const { index, header, align } of numericColumns(table)) {
        if (align === "right") continue;
        // 見出しの欄が空だと位置を示せないため、表を指す
        const name = textOf(header).trim();
        report(name ? header : table, new RuleError(`${index + 1}列目${name ? `「${name}」` : ""}は数値の列のため、区切り行を「---:」にして右寄せにする`));
      }
    },
  };
};
