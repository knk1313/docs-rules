"use strict";
// NOT-039 絵文字を使わない。
// 本文（箇条書、表を含む）の絵文字を、Unicodeの Extended_Pictographic で判定する。
// 見出しの絵文字は、節の目印として許すため見ない（IssueとPRのテンプレートの見出しなど）。
// 「©」「®」「™」、「‼」「⁉」（NOT-003で扱う）、「ℹ」、矢印（「↔」〜「↙」「↩」「↪」）は記号として使うため除く。
// コードブロックとインラインのコードは見ない（textlintのStrに入らないため）。

const PATTERN = /\p{Extended_Pictographic}/gu;
const EXCLUDED = new Set(["©", "®", "‼", "⁉", "™", "ℹ", "↔", "↕", "↖", "↗", "↘", "↙", "↩", "↪"]);

module.exports = function (context) {
  const { Syntax, RuleError, report, getSource, locator } = context;
  // 見出しの中にいる間は数える。textlintは子ノードを、親のHeaderとHeaderExitの間にたどる
  let inHeader = 0;
  return {
    [Syntax.Header]() {
      inHeader += 1;
    },
    [Syntax.HeaderExit]() {
      inHeader -= 1;
    },
    [Syntax.Str](node) {
      if (inHeader > 0) return;
      const text = getSource(node);
      for (const m of text.matchAll(PATTERN)) {
        if (EXCLUDED.has(m[0])) continue;
        report(node, new RuleError(`絵文字「${m[0]}」を使わない`, { padding: locator.range([m.index, m.index + m[0].length]) }));
      }
    },
  };
};
