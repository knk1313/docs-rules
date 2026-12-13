#!/usr/bin/env node
// スキルの置き場所がシンボリックリンクでも、lookup.mjs が節を出すかを確かめる。
// `npx skills add` や手で作ったリンクの先から実行したときに、何も出さずに終了コード0で終わらないようにする。
//
// 使い方（リポジトリの直下から）:
//   node tests/check-lookup-symlink.mjs
//
// 終了コード:
//   0 リンク経由でも節が出た / 1 出なかった

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_DIR = join(ROOT, "skills", "docs-rules");
const ID = "DOC-001";

const work = mkdtempSync(join(tmpdir(), "docs-rules-link-"));
let failed = false;
try {
  const link = join(work, "docs-rules");
  symlinkSync(SKILL_DIR, link, "dir");
  const result = spawnSync(process.execPath, [join(link, "evaluators", "lookup.mjs"), ID], { encoding: "utf8" });
  if (result.status !== 0 || !result.stdout.includes(`### ${ID}`)) {
    console.error(`リンク経由の lookup.mjs ${ID} が節を出さなかった（終了コード ${result.status}）`);
    if (result.stderr) console.error(result.stderr.trimEnd());
    failed = true;
  } else {
    console.log(`リンク経由の lookup.mjs ${ID} は節を出した`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
