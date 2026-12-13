#!/usr/bin/env node
// ルールと指針の節を、IDを指定して抜き出す。ルール集の全体を読まずに、要る節だけを読むため。
//
// 使い方（リポジトリの直下から）:
//   node skills/docs-rules/evaluators/lookup.mjs <ID>...
//   node skills/docs-rules/evaluators/lookup.mjs --violations <score.mjs の出力の JSON のパス>
//
// IDは、rules/ のルール（NOT-022 など）と、guides/ の指針（WRT-003、DOC-001 など）を受け付ける。
// 「### <ID> 」で始まる見出しから、次の見出し（「## 」か「### 」）の手前までを、そのまま出す。
// --violations を付けると、score.mjs の出力から違反の rule_id を重ねずに集め、その節を出す。
// rule_id が null の違反は、ルールの節がないため数えない。
// Node.js の標準モジュールだけで書く。
//
// 終了コード:
//   0 すべての節を出した / 1 見つからないIDがある / 2 引数の誤り

import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXIT_OK = 0;
const EXIT_MISSING = 1;
const EXIT_USAGE = 2;

const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_DIRS = ["rules", "guides"];
const ID_PATTERN = /^[A-Z]+-\d{3}$/;

/** rules/ と guides/ のMarkdownを読み、IDごとの節の本文を返す。 */
export function loadSections(skillDir = SKILL_DIR) {
  const sections = new Map();
  for (const dir of SOURCE_DIRS) {
    const fullDir = join(skillDir, dir);
    for (const name of readdirSync(fullDir).filter((f) => f.endsWith(".md") && f !== "README.md").sort()) {
      const path = `${dir}/${name}`;
      let current = null;
      for (const line of readFileSync(join(fullDir, name), "utf8").split("\n")) {
        const heading = line.match(/^### ([A-Z]+-\d{3}) /);
        if (heading) {
          current = { id: heading[1], path, lines: [line] };
          sections.set(current.id, current);
        } else if (/^#{1,3} /.test(line)) {
          current = null;
        } else if (current) {
          current.lines.push(line);
        }
      }
    }
  }
  return sections;
}

/** score.mjs の出力から、違反のルールIDを重ねずに集める。文書が複数のときの配列にも対応する。 */
function idsFromViolations(path) {
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  const results = Array.isArray(parsed) ? parsed : [parsed];
  const ids = new Set();
  for (const result of results) {
    for (const violation of result.violations ?? []) {
      if (violation.rule_id) ids.add(violation.rule_id);
    }
  }
  return [...ids];
}

function usage(message) {
  console.error(message);
  console.error("使い方: node lookup.mjs <ID>... または node lookup.mjs --violations <score.mjsの出力のJSONのパス>");
  process.exit(EXIT_USAGE);
}

function main(argv) {
  let ids;
  if (argv[0] === "--violations") {
    if (argv.length !== 2) usage("--violations には、JSONのパスを一つだけ渡す");
    if (!existsSync(argv[1])) usage(`ファイルがない: ${argv[1]}`);
    try {
      ids = idsFromViolations(argv[1]);
    } catch (error) {
      usage(`JSONとして読めない: ${argv[1]}（${error.message}）`);
    }
    if (ids.length === 0) {
      console.log("違反のルールIDはない");
      return EXIT_OK;
    }
  } else {
    if (argv.length === 0) usage("IDを一つ以上渡す");
    ids = [...new Set(argv.map((id) => id.toUpperCase()))];
    const invalid = ids.filter((id) => !ID_PATTERN.test(id));
    if (invalid.length > 0) usage(`IDの形でない: ${invalid.join("、")}`);
  }

  const sections = loadSections();
  const missing = [];
  const blocks = [];
  for (const id of ids) {
    const section = sections.get(id);
    if (!section) {
      missing.push(id);
      continue;
    }
    blocks.push(`<!-- ${section.path} -->\n${section.lines.join("\n").trimEnd()}`);
  }
  if (blocks.length > 0) console.log(blocks.join("\n\n"));
  if (missing.length > 0) {
    console.error(`見つからないID: ${missing.join("、")}`);
    return EXIT_MISSING;
  }
  return EXIT_OK;
}

// 直接実行されたときだけ main を呼ぶ（tests/check-skill-refs.mjs などから import されたときは呼ばない）。
// スキルの置き場所がシンボリックリンクだと、import.meta.url はリンクを解いた実パスになり、
// process.argv[1] はリンクのままのパスになる。両方のリンクを解いてから比べる。
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  process.exit(main(process.argv.slice(2)));
}
