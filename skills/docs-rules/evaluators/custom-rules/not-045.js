"use strict";
// NOT-045 範囲は全角の波ダッシュで書き、「〜」と「～」のどちらかにそろえる。
// 1. 範囲を示す半角の「~」を指摘し、全角に直す候補を返す。文書で使っている形に合わせ、なければ「〜」にする。
//    前が数字か「%」か和文の文字で、後ろが数字か通貨の記号か和文の文字のもの（「1時~2時」「10%~20%」）を範囲とみなす。
//    前後の両方に半角スペースがあるもの（「10:00 ~ 12:00」）と、数字から2字以内で後ろに何もないもの（「開場は10時~」）も含める。
// 2. 「〜」（U+301C、波ダッシュ）と「～」（U+FF5E、全角チルダ）を数え、文書の中で少ない方を指摘する。
//    二つは見た目がほとんど同じだが別の文字で、検索で一致しない。
//    多い方が7割以上なら多い方に直す候補を返し、7割に満たないときは利用者に確かめるよう伝える（lib/rule-helpers.js）。

const { JAPANESE, consistencyRule, fixable, isQuotedSymbol, replaceRule } = require("../lib/rule-helpers.js");

const consistency = consistencyRule([
  {
    name: "波ダッシュ",
    collect: (text) => [...text.matchAll(/[〜～]/g)].map((m) => ({ index: m.index, form: m[0] })),
  },
]).linter;

const FROM = `(?:[0-9%]|${JAPANESE.source})`;
const TO = `(?:[0-9¥$]|${JAPANESE.source})`;
const RANGE = new RegExp(`(?<=${FROM})~(?=${TO})|(?<=${FROM} )~(?= ${TO})|(?<=[0-9][^\\s~]{0,2})~(?=\\s|$)`, "gu");

const range = replaceRule({
  find: (text, source) => {
    const count = (ch) => source.split(ch).length - 1;
    const to = count("～") > count("〜") ? "～" : "〜";
    return [...text.matchAll(RANGE)]
      .filter((m) => !isQuotedSymbol(text, m.index, 1))
      .map((m) => ({ index: m.index, length: 1, to }));
  },
}).linter;

module.exports = fixable((context) => ({ ...consistency(context), ...range(context) }));
