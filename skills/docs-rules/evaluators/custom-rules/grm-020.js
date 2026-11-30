"use strict";
// GRM-020 二重敬語を使わない。
// 尊敬語に、さらに尊敬の「れる」を重ねた形（「お読みになられる」「おっしゃられる」）を判定し、「れる」を外した形を候補として返す。
// 敬語の指針が習慣として定着した例に挙げる「お召し上がりになる」「お見えになる」「お伺いする」は判定しない。

const { fixable } = require("../lib/rule-helpers.js");

// 「なられ」「おっしゃられ」などの後ろに続く活用語尾と、「れる」を外したときの形
const ENDINGS = {
  な: { る: "なる", た: "なった", ます: "なります", まし: "なりまし", て: "なって", ない: "ならない" },
  おっしゃ: { る: "おっしゃる", た: "おっしゃった", ます: "おっしゃいます", まし: "おっしゃいまし", て: "おっしゃって", ない: "おっしゃらない" },
  いらっしゃ: { る: "いらっしゃる", た: "いらっしゃった", ます: "いらっしゃいます", まし: "いらっしゃいまし", て: "いらっしゃって", ない: "いらっしゃらない" },
  召し上が: { る: "召し上がる", た: "召し上がった", ます: "召し上がります", まし: "召し上がりまし", て: "召し上がって", ない: "召し上がらない" },
};
const ENDING = "(ない|ます|まし|る|た|て)";
const PATTERNS = [
  // 「お（ご）〜になる」に「れる」を重ねた形。「先生になられる」のように「お」「ご」のないものは、二重敬語ではないため除く
  { re: new RegExp(`(?:[おご御][一-龯々]{1,4}[ぁ-ゖ]?|お召し上がり)に(な)られ${ENDING}`, "g"), stem: "な" },
  { re: new RegExp(`(おっしゃ)られ${ENDING}`, "g"), stem: "おっしゃ" },
  { re: new RegExp(`(いらっしゃ)られ${ENDING}`, "g"), stem: "いらっしゃ" },
  { re: new RegExp(`(召し上が)られ${ENDING}`, "g"), stem: "召し上が" },
];

module.exports = fixable(reporter);

function reporter(context) {
  const { Syntax, RuleError, report, getSource, fixer, locator } = context;
  return {
    [Syntax.Str](node) {
      const text = getSource(node);
      for (const { re, stem } of PATTERNS) {
        for (const m of text.matchAll(re)) {
          // 置き換えるのは、語幹（「な」「おっしゃ」など）から活用語尾までの部分
          const from = m.index + m[0].lastIndexOf(m[1] + "られ");
          const to = m.index + m[0].length;
          const replacement = ENDINGS[stem][m[2]];
          report(
            node,
            new RuleError(`「${m[0]}」は二重敬語`, {
              padding: locator.range([m.index, to]),
              fix: fixer.replaceTextRange([from, to], replacement),
            })
          );
        }
      }
    },
  };
}
