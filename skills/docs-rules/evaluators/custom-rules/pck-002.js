"use strict";
// PCK-002 図表を本文で参照し、参照した番号の図表を置く。
// キャプションの番号と、本文の「図1」「表2」を突き合わせる。「図1〜3」「図1、2」「図1と2」のような並びも参照として読む。
// 「地図」「代表」のような語の一部と、「図3枚」のような数え方は参照とみなさない。「[3]の図2」は、ほかの文献の図とみなす。
// キャプションの付いた図表が一つもない種類は、章だけの原稿などがあるため、参照先の有無を見ない。

const { NUMBER, collectFloats, referenceBlocks, walkStr } = require("../lib/paper-helpers.js");

const REFERENCE = new RegExp(
  `(?<!\\]の)((?<![地意構縮系略合版企])図|(?<![代発公年付別])表)\\s*(${NUMBER})(?![0-9]|[枚つ点種個列行])((?:(?:[〜～、,と]|から|および|及び)\\s*[0-9]+(?![0-9]))*)`,
  "g"
);

/** 参照の並び（「1」と「〜3」「、5」）を、番号の文字列の一覧にする。 */
function numbersOf(first, rest) {
  const numbers = [first];
  let prev = Number(first);
  for (const m of rest.matchAll(/([〜～、,と]|から|および|及び)\s*([0-9]+)/g)) {
    const n = Number(m[2]);
    if (/[〜～]|から/.test(m[1]) && n - prev <= 200) for (let k = prev + 1; k < n; k += 1) numbers.push(String(k));
    numbers.push(m[2]);
    prev = n;
  }
  return numbers;
}

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  return {
    [Syntax.Document](document) {
      const captions = collectFloats(document).map((f) => f.caption).filter(Boolean);
      const defined = new Set(captions.map((c) => c.kind + c.number));
      const kinds = new Set(captions.map((c) => c.kind));
      const captionNodes = new Set(captions.map((c) => c.node));
      const references = referenceBlocks(document);
      const mentioned = new Set();

      walkStr(
        document,
        (node) => {
          for (const m of getSource(node).matchAll(REFERENCE)) {
            for (const n of numbersOf(m[2], m[3])) mentioned.add(m[1] + n);
            if (kinds.has(m[1]) && !defined.has(m[1] + m[2])) {
              const range = [m.index, m.index + m[0].length];
              report(node, new RuleError(`「${m[1]}${m[2]}」を参照しているが、その番号のキャプションがない`, { padding: locator.range(range) }));
            }
          }
        },
        (node) => captionNodes.has(node) || references.has(node) || node.type === Syntax.Header
      );

      for (const c of captions) {
        if (!mentioned.has(c.kind + c.number)) report(c.node, new RuleError(`「${c.kind}${c.number}」を本文で参照していない`));
      }
    },
  };
};
