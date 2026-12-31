"use strict";
// NOT-045 範囲は全角の波ダッシュで書き、「〜」と「～」のどちらかにそろえる。
// 1. 数字か和文の文字に挟まれた半角の「~」を指摘し、全角に直す候補を返す。文書で使っている形に合わせ、なければ「〜」にする。
//    同じ段落に「~」が二つあると、Markdownは間を取り消し線（Delete）として読むため、Deleteの両端も見る。
// 2. 「〜」（U+301C、波ダッシュ）と「～」（U+FF5E、全角チルダ）を数え、文書の中で少ない方を指摘する。
//    二つは見た目がほとんど同じだが別の文字で、検索で一致しない。
//    多い方が7割以上なら多い方に直す候補を返し、7割に満たないときは利用者に確かめるよう伝える（lib/rule-helpers.js）。

const { JAPANESE, consistencyRule, fixable, isQuotedSymbol } = require("../lib/rule-helpers.js");

const consistency = consistencyRule([
  {
    name: "波ダッシュ",
    collect: (text) => [...text.matchAll(/[〜～]/g)].map((m) => ({ index: m.index, form: m[0] })),
  },
]).linter;

const isRangeEnd = (ch) => ch !== undefined && (/[0-9]/.test(ch) || JAPANESE.test(ch));

module.exports = fixable(function (context) {
  const { Syntax, RuleError, report, getSource, fixer, locator } = context;
  const base = consistency(context);
  let source = "";
  let wave = "〜";

  /** ノードの中のindexの位置にある「~」を、前後の文字を見て指摘する。 */
  function check(node, index) {
    const at = node.range[0] + index;
    if (!isRangeEnd(source[at - 1]) || !isRangeEnd(source[at + 1]) || isQuotedSymbol(source, at, 1)) return;
    const range = [index, index + 1];
    report(
      node,
      new RuleError(`範囲を示す半角の「~」は、全角の「${wave}」で書く`, {
        padding: locator.range(range),
        fix: fixer.replaceTextRange(range, wave),
      })
    );
  }

  return {
    ...base,
    [Syntax.Document](node) {
      source = getSource(node);
      const count = (ch) => source.split(ch).length - 1;
      wave = count("～") > count("〜") ? "～" : "〜";
    },
    [Syntax.Str](node) {
      base[Syntax.Str](node);
      for (const m of getSource(node).matchAll(/~/g)) check(node, m.index);
    },
    [Syntax.Delete](node) {
      const text = getSource(node);
      if (text.startsWith("~~")) return;
      check(node, 0);
      check(node, text.length - 1);
    },
  };
});
