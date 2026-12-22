#!/usr/bin/env node
// SKILL.md が名前を挙げるルールと指針のIDが、rules/ と guides/ にあるかを確かめる。
// SKILL.md の「書く前の要点」はルールと指針の要約のため、IDを消したり番号を変えたりしたときに、要約だけが古いまま残らないようにする。
//
// 使い方（リポジトリの直下から）:
//   node tests/check-skill-refs.mjs
//
// 終了コード:
//   0 すべてのIDがある / 1 ないIDがある

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { loadSections } from "../skills/docs-rules/evaluators/lookup.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = join(ROOT, "skills", "docs-rules");

const sections = loadSections(SKILL_DIR);
const text = readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8");
const ids = [...new Set(text.match(/\b(?:NOT|GRM|FW|MKD|STR|PCK|WRT|DOC|PAP)-\d{3}\b/g) ?? [])];
const missing = ids.filter((id) => !sections.has(id));

if (missing.length > 0) {
  console.error(`SKILL.mdにあり、rules/とguides/にないID: ${missing.join("、")}`);
  process.exit(1);
}
console.log(`SKILL.mdのID ${ids.length}件は、すべてrules/かguides/にある`);
