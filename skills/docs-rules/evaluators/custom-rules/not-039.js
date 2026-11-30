"use strict";
// NOT-039 絵文字を使わない。
// 本文（箇条書、表を含む）の絵文字を、Unicodeの Extended_Pictographic で判定する。
// 見出しの絵文字は、節の目印として許すため見ない（IssueとPRのテンプレートの見出しなど）。
// 「©」「®」「™」、「‼」「⁉」（段落の末尾にあれば、ja-no-mixed-periodがNOT-002として指摘する）、「ℹ」、矢印（「↔」〜「↙」「↩」「↪」）は記号として使うため除く。

const { patternRule } = require("../lib/rule-helpers.js");

const EXCLUDED = new Set(["©", "®", "‼", "⁉", "™", "ℹ", "↔", "↕", "↖", "↗", "↘", "↙", "↩", "↪"]);

module.exports = patternRule({
  pattern: /\p{Extended_Pictographic}/gu,
  message: (m) => `絵文字「${m[0]}」を使わない`,
  skip: (m) => EXCLUDED.has(m[0]),
  outside: ["Header"],
});
