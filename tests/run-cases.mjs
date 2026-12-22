#!/usr/bin/env node
// ルールごとの正例（ok）と誤例（ng）を score.mjs で検査し、期待どおりかを確かめる。
//
// 使い方（リポジトリの直下から）:
//   node tests/run-cases.mjs
//
// tests/cases/*.md の「## <ルールID>」の節にある、情報文字列が「markdown ng」「markdown ok」のコードブロックを1件の文書とみなす。
// - ng の文書：そのルールIDの違反が出る
// - ok の文書：そのルールIDの違反が出ない（ほかのルールの違反は見ない）
// - どちらの文書でも、ルールIDのない（rule_id が null の）指摘が出ない
// あわせて、rules/*.md のすべてのルールに、ng と ok が一つ以上あり、「重要度」と「確度」が決まった値で書いてあるかを見る。
//
// 情報文字列の末尾に「body」を付けた例（「markdown ok body」）は、IssueやPRの本文として score.mjs に --body を付けて検査する。
// 「paper」を付けた例（「markdown ok paper」）は、論文として --paper を付けて検査する。
// 「markdown」の代わりに「latex」と書いた例（「latex ng」）は、LaTeXの原稿（.tex）として検査する。
// 「text」と書いた例（「text ok」）は、プレーンテキスト（.txt）として検査する。
//
// 文書の中の「{{U+XXXX}}」は、その文字に置き換える。行末の空白や見えない文字を、ケースのファイルにそのまま書かないため。
//
// 終了コード:
//   0 すべて期待どおり / 1 期待と違うものがある / 3 score.mjs を実行できなかった

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CASES_DIR = join(ROOT, "tests", "cases");
const RULES_DIR = join(ROOT, "skills", "docs-rules", "rules");
const SCORE = join(ROOT, "skills", "docs-rules", "evaluators", "score.mjs");

const GRADES = { 重要度: new Set(["誤り", "推奨"]), 確度: new Set(["高", "中"]) };

/** rules/*.md から、ルールIDと「重要度」「確度」の値を読む。 */
function loadRules() {
  const rules = new Map();
  for (const name of readdirSync(RULES_DIR).filter((f) => f.endsWith(".md") && f !== "README.md")) {
    let current = null;
    for (const line of readFileSync(join(RULES_DIR, name), "utf8").split("\n")) {
      const heading = line.match(/^### ([A-Z]+-\d{3}) /);
      if (heading) {
        current = { id: heading[1], file: name, grades: {} };
        rules.set(current.id, current);
        continue;
      }
      const grade = line.match(/^- (重要度|確度)：(.+)$/);
      if (grade && current) current.grades[grade[1]] = grade[2].trim();
    }
  }
  return rules;
}

/** ケースのファイルから、{ id, kind, mode, extension, text, source } の一覧を作る。mode は、情報文字列の末尾の語（"body"、"paper"、なければ ""）。 */
function loadCases() {
  const cases = [];
  // README.md は書き方の説明で、例のコードブロックをケースとして読まないため除く
  for (const name of readdirSync(CASES_DIR).filter((f) => f.endsWith(".md") && f !== "README.md").sort()) {
    const lines = readFileSync(join(CASES_DIR, name), "utf8").split("\n");
    let id = null;
    for (let i = 0; i < lines.length; i += 1) {
      const heading = lines[i].match(/^## ([A-Z]+-\d{3})\b/);
      if (heading) {
        id = heading[1];
        continue;
      }
      const open = lines[i].match(/^(`{3,}|~{3,})(markdown|latex|text) (ng|ok)(?: (body|paper))?\s*$/);
      if (!open) continue;
      const fence = open[1];
      const body = [];
      let j = i + 1;
      // 開いた記号と同じ字だけが、同じ長さ以上並んだ行で閉じる
      const close = new RegExp(`^${fence[0] === "`" ? "`" : "~"}{${fence.length},}\\s*$`);
      while (j < lines.length && !close.test(lines[j])) {
        body.push(lines[j]);
        j += 1;
      }
      const text = `${body.join("\n")}\n`.replace(/\{\{U\+([0-9A-F]{4,6})\}\}/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
      cases.push({ id, kind: open[3], mode: open[4] ?? "", extension: { markdown: "md", latex: "tex", text: "txt" }[open[2]], text, source: `${name}:${i + 1}` });
      i = j;
    }
  }
  return cases;
}

function main() {
  const rules = loadRules();
  const cases = loadCases();
  const failures = [];

  // ルールの側の確認：ケースの有無と、重要度・確度の値
  for (const rule of rules.values()) {
    for (const kind of ["ng", "ok"]) {
      if (!cases.some((c) => c.id === rule.id && c.kind === kind)) failures.push(`${rule.id}：${kind}の例がない`);
    }
    for (const [item, allowed] of Object.entries(GRADES)) {
      const value = rule.grades[item];
      if (!allowed.has(value)) failures.push(`${rule.id}：「${item}」が${value === undefined ? "ない" : `決まった値でない（${value}）`}（${rule.file}）`);
    }
  }
  for (const c of cases) {
    if (!c.id) failures.push(`${c.source}：ルールIDの節の外にある`);
    else if (!rules.has(c.id)) failures.push(`${c.source}：rules/にないルールID（${c.id}）`);
  }

  // ケースを1件ずつファイルに書き、score.mjs を起動して検査する。
  // 「body」「paper」を付けた例は、同じ名前のオプションを付けて別に1回ずつ起動する
  const dir = mkdtempSync(join(tmpdir(), "docs-rules-cases-"));
  try {
    const files = cases.map((c, i) => {
      const file = join(dir, `${String(i).padStart(3, "0")}-${c.id}-${c.kind}.${c.extension}`);
      writeFileSync(file, c.text);
      return file;
    });
    const outputs = new Array(cases.length);
    for (const mode of ["", "body", "paper"]) {
      const indexes = cases.map((c, i) => (c.mode === mode ? i : -1)).filter((i) => i >= 0);
      if (indexes.length === 0) continue;
      const args = [SCORE, ...(mode ? [`--${mode}`] : []),...indexes.map((i) => files[i])];
      const result = spawnSync(process.execPath, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
      if (result.status !== 0 && result.status !== 1) {
        process.stderr.write(`score.mjs を実行できなかった（終了コード${result.status}）: ${result.stderr.trim()}\n`);
        return 3;
      }
      const parsed = JSON.parse(result.stdout);
      (Array.isArray(parsed) ? parsed : [parsed]).forEach((output, k) => {
        outputs[indexes[k]] = output;
      });
    }
    cases.forEach((c, i) => {
      // 対応するルールのない判定手段の指摘（依存の版上げで増えたルールなど）は、どの例でも失敗にする
      for (const v of outputs[i].violations.filter((x) => x.rule_id === null)) {
        failures.push(`${c.source}：ルールIDのない指摘が出た（${v.checker}「${v.excerpt}」）`);
      }
      const hits = outputs[i].violations.filter((v) => v.rule_id === c.id);
      if (c.kind === "ng" && hits.length === 0) failures.push(`${c.source}：${c.id}のngの例で、違反が出なかった`);
      if (c.kind === "ok" && hits.length > 0) {
        failures.push(`${c.source}：${c.id}のokの例で、違反が出た（${hits.map((v) => `${v.line}行「${v.excerpt}」`).join("、")}）`);
      }
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const summary = `ルール${rules.size}件、ケース${cases.length}件（ng ${cases.filter((c) => c.kind === "ng").length}件、ok ${cases.filter((c) => c.kind === "ok").length}件）`;
  if (failures.length > 0) {
    process.stdout.write(`${summary}：期待と違うもの${failures.length}件\n${failures.map((f) => `- ${f}`).join("\n")}\n`);
    return 1;
  }
  process.stdout.write(`${summary}：すべて期待どおり\n`);
  return 0;
}

process.exitCode = main();
