"use strict";
// NOT-045 波ダッシュは、「〜」と「～」のどちらかにそろえる。
// 「〜」（U+301C、波ダッシュ）と「～」（U+FF5E、全角チルダ）を数え、文書の中で少ない方を指摘する。
// 二つは見た目がほとんど同じだが別の文字で、検索で一致しない。
// 多い方が7割以上なら多い方に直す候補を返し、7割に満たないときは利用者に確かめるよう伝える（lib/rule-helpers.js）。

const { consistencyRule } = require("../lib/rule-helpers.js");

module.exports = consistencyRule([
  {
    name: "波ダッシュ",
    collect: (text) => [...text.matchAll(/[〜～]/g)].map((m) => ({ index: m.index, form: m[0] })),
  },
]);
