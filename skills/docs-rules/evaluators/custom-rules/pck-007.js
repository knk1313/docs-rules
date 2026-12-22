"use strict";
// PCK-007 先行研究の問題点を「〜が問題である」で済ませない。
// 「〜が問題である」「〜が問題だ」「〜が問題となる」の形を、本文から探す。見出しの中は見ない。

const { patternRule } = require("../lib/rule-helpers.js");

module.exports = patternRule({
  pattern: /が(?:大きな|重大な|主な)?問題(?:である|であった|です|だ(?!け)|だった|と(?:なる|なった|なっている|なります))/g,
  message: (m) => `「${m[0]}」ではなく、「〜できない」「〜していない」「〜が明らかになっていない」の形で書く`,
  outside: ["Header"],
});
