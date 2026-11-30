"use strict";
// STR-002 「次のN点」のように数を挙げたら、続く箇条書の項目をその数にする。
// 段落が「次の3点」「次の二つ」などを含み、直後に箇条書が続くとき、箇条書の項目の数と比べる。
// 箇条書の入れ子の項目は数えない。直後が箇条書でない段落は見ない。

const KANJI_DIGITS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const PATTERN = /次の([0-9０-９]+|[一二三四五六七八九十]+)(?:つ|点|件|項目|個|種類|段階|通り|手順|項)/;

/** 「3」「３」「三」「十二」を数にする。読めないときはnull。 */
function toNumber(text) {
  const half = text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (/^[0-9]+$/.test(half)) return Number(half);
  if (text === "十") return 10;
  const m = text.match(/^([一二三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m) return (m[1] ? KANJI_DIGITS[m[1]] : 1) * 10 + (m[2] ? KANJI_DIGITS[m[2]] : 0);
  return KANJI_DIGITS[text] ?? null;
}

/** 段落の子ノードから、表示される文言を取り出す。 */
function textOf(node) {
  if (typeof node.value === "string") return node.value;
  return (node.children || []).map(textOf).join("");
}

module.exports = function (context) {
  const { Syntax, RuleError, report } = context;

  /** 子ノードの並びを見て、「段落→箇条書」の組を比べる。入れ子の中も見る。 */
  function visit(node) {
    const children = node.children || [];
    children.forEach((child, i) => {
      const next = children[i + 1];
      if (child.type === Syntax.Paragraph && next && next.type === Syntax.List) {
        const m = textOf(child).match(PATTERN);
        const declared = m ? toNumber(m[1]) : null;
        const actual = next.children.length;
        if (declared !== null && declared !== actual) {
          report(child, new RuleError(`「${m[0]}」と書いたが、続く箇条書の項目は${actual}個`));
        }
      }
      visit(child);
    });
  }

  return {
    [Syntax.Document](node) {
      visit(node);
    },
  };
};
