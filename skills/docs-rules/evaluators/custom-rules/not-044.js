"use strict";
// NOT-044 和文の中の括弧とコロンは、全角と半角のどちらかにそろえる。
// 和文の中の丸括弧（「（」と「(」、「）」と「)」）とコロン（「：」と「:」）を数え、文書の中で少ない方を指摘する。
// 半角の記号は、隣に和文の文字があるものだけを数える。「Node.js (v18)」「10:30」のような欧文の中の記号は数えない。
// 引用ブロックの中の記号は、原文を変えないため、指摘せず数にも入れない。
// 中が1字の括弧（「Ⅱ5ウ(イ)」「句点(。)」）は、項目番号や記号の書き方のため数えない。
// 多い方が7割以上なら多い方に直す候補を返し、7割に満たないときは利用者に確かめるよう伝える（lib/rule-helpers.js）。

const { consistencyRule } = require("../lib/rule-helpers.js");

// 和文の文字（漢字、仮名、全角の記号と英数字）
const JAPANESE = /[　-ヿ㐀-鿿豈-﫿＀-￯]/u;

/**
 * 中が1字の括弧（「(イ)」「(3)」「(。)」）かを見る。項目番号やルール名の書き方で、全角と半角が決まっていることが多いため数えない。
 * offset は、括弧の字から中の1字を挟んだ相手の括弧までの距離（開き括弧なら2、閉じ括弧なら-2）。
 */
function isSingleCharacter(text, i, offset) {
  const pair = text[i + offset];
  return pair !== undefined && "()（）".includes(pair) && pair !== text[i];
}

/** 全角の記号 full と半角の記号 half の出現箇所を返す。半角は、前後のどちらかが和文の文字のものだけ。 */
function collector(full, half, { before = true, after = true, pairOffset = 0 } = {}) {
  return (text) => {
    const out = [];
    for (let i = 0; i < text.length; i += 1) {
      if (pairOffset && (text[i] === full || text[i] === half) && isSingleCharacter(text, i, pairOffset)) continue;
      if (text[i] === full) out.push({ index: i, form: full });
      else if (text[i] === half && ((before && JAPANESE.test(text[i - 1] ?? "")) || (after && JAPANESE.test(text[i + 1] ?? "")))) {
        out.push({ index: i, form: half });
      }
    }
    return out;
  };
}

module.exports = consistencyRule([
  { name: "開き括弧", collect: collector("（", "(", { pairOffset: 2 }) },
  { name: "閉じ括弧", collect: collector("）", ")", { pairOffset: -2 }) },
  // コロンは、前が和文の文字のもの（「項目:説明」）だけを数える
  { name: "コロン", collect: collector("：", ":", { after: false }) },
], { outside: ["BlockQuote"] });
