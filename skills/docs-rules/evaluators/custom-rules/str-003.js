"use strict";
// STR-003 日付と曜日を合わせる。
// 年の入った日付の直後に括弧で曜日を書いたもの（「2026年11月30日（月）」「2026-11-30 (月)」）を判定し、正しい曜日を候補として返す。
// 年のない日付は、曜日を確かめられないため見ない。

const { fixable } = require("../lib/rule-helpers.js");

const WEEKDAYS ="日月火水木金土";
const PATTERNS = [
  /(\d{4})年(\d{1,2})月(\d{1,2})日\s*[（(]([日月火水木金土])(?:曜日?)?[）)]/g,
  /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\s*[（(]([日月火水木金土])(?:曜日?)?[）)]/g,
];

module.exports = fixable(reporter);

function reporter(context) {
  const { Syntax, RuleError, report, getSource, fixer, locator } = context;
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const re of PATTERNS) {
        for (const m of text.matchAll(re)) {
          const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
          const date = new Date(Date.UTC(year, month - 1, day));
          // 存在しない日付（2月30日など）は、曜日を比べられないため見ない
          if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) continue;
          const actual = WEEKDAYS[date.getUTCDay()];
          if (actual === m[4]) continue;
          // 開き括弧の直後の、曜日の1字だけを置き換える。「（日曜日）」では、最後の「日」が曜日ではない
          const at = m.index + m[0].search(/[（(]/) + 1;
          report(
            node,
            new RuleError(`${year}年${month}月${day}日は${actual}曜日`, {
              padding: locator.range([m.index, m.index + m[0].length]),
              fix: fixer.replaceTextRange([at, at + 1], actual),
            })
          );
        }
      }
    },
  };
}
