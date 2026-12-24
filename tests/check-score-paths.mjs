#!/usr/bin/env node
// 文書の名前や置き場所が変わっても、score.mjs が同じ違反を返すかを確かめる。
// textlint は、「[ ]」などの記号をグロブとして読み、node_modules の中や、知らない拡張子（.MD、.mdx、拡張子なし）の文書を黙って飛ばす。
// markdownlint-cli2 は、文書と同じフォルダーにある設定を、docs-rules の設定に重ねる。
// どちらも、検査していない文書が「違反なし」になるため、置き場所で結果が変わらないことを見る。
//
// 使い方（リポジトリの直下から）:
//   node tests/check-score-paths.mjs
//
// 終了コード:
//   0 すべて同じ違反が出た / 1 違うものがある

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCORE = join(ROOT, "skills", "docs-rules", "evaluators", "score.mjs");

// textlint の違反（FW-001）と markdownlint の違反（MKD-004）を、一つずつ含む文書
const SOURCE = "# 設定の手順\n\n* 設定を変更することができる。\n";
const EXPECTED = "MKD-004:3 FW-001:3";

const PATHS = [
  "memo.md",
  "[2026] memo.md",
  "[slug]/memo.md",
  "{a,b}.md",
  "memo (1).md",
  "MEMO.MD",
  "memo.mdx",
  "memo",
  "node_modules/pkg/memo.md",
  "project/memo.md",
];

/** 違反を「ルールID:行」の並びにする。 */
function summary(output) {
  return output.violations.map((v) => `${v.rule_id}:${v.line}`).sort().join(" ");
}

const expected = EXPECTED.split(" ").sort().join(" ");
const work = mkdtempSync(join(tmpdir(), "docs-rules-paths-"));
const failures = [];
try {
  for (const path of PATHS) {
    const file = join(work, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, SOURCE);
  }
  // 文書のあるリポジトリが、自分の markdownlint の設定を持つとき
  writeFileSync(join(work, "project", ".markdownlint.json"), '{ "default": false }\n');

  const run = (paths) => spawnSync(process.execPath, [SCORE, ...paths], { cwd: work, encoding: "utf8" });
  for (const path of PATHS) {
    const result = run([path]);
    if (result.status !== 1) {
      failures.push(`${path}：終了コード${result.status} ${result.stderr.trim()}`);
      continue;
    }
    const output = JSON.parse(result.stdout);
    if (output.file !== path) failures.push(`${path}：file が「${output.file}」になった`);
    if (summary(output) !== expected) failures.push(`${path}：違反が「${summary(output)}」になった（期待は「${expected}」）`);
  }

  // まとめて渡しても、文書ごとの結果が入れ替わらない
  const clean = "clean.md";
  writeFileSync(join(work, clean), "# 設定の手順\n\n設定を変更できる。\n");
  const mixed = run(["[2026] memo.md", clean, "[slug]/memo.md"]);
  const got = mixed.status === 1 ? JSON.parse(mixed.stdout).map((o) => `${o.file}=${summary(o)}`) : [`終了コード${mixed.status}`];
  const want = [`[2026] memo.md=${expected}`, `${clean}=`, `[slug]/memo.md=${expected}`];
  if (got.join("|") !== want.join("|")) failures.push(`まとめて渡したとき：「${got.join("、")}」になった`);
} finally {
  rmSync(work, { recursive: true, force: true });
}

if (failures.length > 0) {
  console.error(failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}
console.log(`名前と置き場所${PATHS.length}通りで、同じ違反が出た`);
