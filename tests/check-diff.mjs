#!/usr/bin/env node
// 意味の差分の検査（diff.mjs）が、表記のルールで変わる形を同じ語として数え、意味が変わった箇所だけを返すかを確かめる。
//
// 使い方（リポジトリの直下から）:
//   node tests/check-diff.mjs
//
// 終了コード:
//   0 すべて期待どおり / 1 期待と違うものがある

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIFF = join(ROOT, "skills", "docs-rules", "evaluators", "diff.mjs");

// before を after に直したときに、返ってほしい変化。「-語」が減った語、「+語」が増えた語
const CASES = [
  // 敬体を常体にそろえる（GRM-001）だけの直し
  { before: "古い形式を読みません。値は変わりません。画面は動きません。", after: "古い形式を読まない。値は変わらない。画面は動かない。", want: [] },
  { before: "消えません。見ません。できません。届いていません。", after: "消えない。見ない。できない。届いていない。", want: [] },
  { before: "必要ではありません。問題はありませんでした。", after: "必要ではない。問題はなかった。", want: [] },
  { before: "確認せず、送らずに終える。読まず、進む。", after: "確認しないで、送らないで終える。読まないで、進む。", want: [] },
  // 否定ではない「ず」
  { before: "まず、設定を開く。", after: "設定を開く。", want: [] },
  { before: "必ず、確かめる。終わるはず。", after: "確かめる。終わる。", want: ["-必ず", "-はず"] },
  // 意味が変わった直し
  { before: "ファイルは消えません。", after: "ファイルは消えます。", want: ["-消えない"] },
  { before: "保存しない。削除しない。", after: "保存しない。", want: ["-除しない"] },
  { before: "この機能は使えません。", after: "この機能は使わない。", want: ["-使えない", "+使わない"] },
  { before: "上限は１，０００件で、おそらく足りる。", after: "上限は100件で、足りる。", want: ["-1000", "+100", "-おそらく"] },
  // 数の桁、符号、「約」「以上」が落ちた直し
  { before: "費用は3万円。", after: "費用は3円。", want: ["-3万", "+3"] },
  { before: "売上は前年比-5%だった。", after: "売上は前年比5%だった。", want: ["--5%", "+5%"] },
  { before: "10人以上で開く。上限は5件以下。", after: "10人で開く。上限は5件未満。", want: ["-10人以上", "-5件以下", "+10", "+5件未満"] },
  { before: "約10分で終わる。最大20件を出す。", after: "10分で終わる。20件を出す。", want: ["-約10", "-最大20", "+10", "+20"] },
  // 表記だけの直し。範囲の「-」は符号に数えず、数と単位の間のスペースと、単位の言い換えは見ない
  { before: "1-20件を、1月-3月と1月5日-7日の10:00-12:00に出す。", after: "1〜20件を、1月〜3月と1月5日〜7日の10:00〜12:00に出す。", want: [] },
  { before: "10 人以上、3 万円、−5%、契約10件、80％以上。", after: "10名以上、3万円、-5%、契約は10件、80%以上。", want: [] },
];

const work = mkdtempSync(join(tmpdir(), "docs-rules-diff-"));
let failed = 0;
try {
  const [before, after] = ["before.md", "after.md"].map((name) => join(work, name));
  for (const c of CASES) {
    writeFileSync(before, `${c.before}\n`);
    writeFileSync(after, `${c.after}\n`);
    const result = spawnSync(process.execPath, [DIFF, before, after], { encoding: "utf8" });
    const got = result.stdout
      ? JSON.parse(result.stdout).changes.flatMap((ch) => [...ch.removed.map((w) => `-${w.word}`), ...ch.added.map((w) => `+${w.word}`)])
      : [result.stderr.trim()];
    const status = c.want.length > 0 ? 1 : 0;
    if (result.status === status && JSON.stringify(got) === JSON.stringify(c.want)) continue;
    failed += 1;
    console.error(`「${c.before}」→「${c.after}」\n  期待：${c.want.join("、") || "変化なし"}（終了コード ${status}）\n  結果：${got.join("、") || "変化なし"}（終了コード ${result.status}）`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(failed === 0 ? `意味の差分 ${CASES.length}件は、すべて期待どおり` : `意味の差分 ${CASES.length}件のうち${failed}件が期待と違う`);
process.exit(failed === 0 ? 0 : 1);
