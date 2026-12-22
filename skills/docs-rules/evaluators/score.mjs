#!/usr/bin/env node
// docs-rules のルールベース採点の入口（#21）。
//
// 使い方（リポジトリの直下から）:
//   node skills/docs-rules/evaluators/score.mjs [--body] [--paper] <文書のパス>...
//
// textlint と markdownlint-cli2 を呼び、結果を docs-rules のルールIDに直して JSON で返す。
// 文書を二つ以上渡すと、ツールの起動を1回にまとめて採点し、文書ごとの結果を配列で返す。
// --body は、IssueやPRの本文のように、題名を別の欄に書く文書として採点する。文書が見出し1で始まらなくても指摘しない（MKD-002 の MD041）。
// --paper は、論文として採点する。「適用：論文」と書いたルール（rules/paper.md）を、ほかのルールに足して検査する。
// どちらも、渡したすべての文書に効く。
// 拡張子が .txt の文書（大文字小文字を問わない）はMarkdownではないため、Markdownの記法のルール（MKD-）を検査しない。
// 拡張子が .tex の文書は、LaTeXの原稿として読む。--paper がなくても論文として検査し、markdownlint は使わない（lib/latex.mjs）。
// Node.js の標準モジュールだけで書き、利用者に npm install を求めない。
//
// 採点で使うパッケージは、初回の実行で package-lock.json の版のとおりに利用者のキャッシュへ入れる（npm ci）。
// インストール時のスクリプトは動かさない。ロックファイルが変わると別の場所に入れ直す。
//
// 終了コード:
//   0 違反なし / 1 違反あり / 2 引数の誤り / 3 textlint か markdownlint を実行できなかった（Node.js が古い、パッケージの取得の失敗など）

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkLatex, loadProjects, toText } from "./lib/latex.mjs";

const EVALUATORS_DIR = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = resolve(EVALUATORS_DIR, "..");
const RULES_DIR = join(SKILL_DIR, "rules");

// 使わなくなった版のキャッシュを消すまでの日数。並行して動く別の版のスキルが使っているものを消さないため、すぐには消さない
const CACHE_KEEP_DAYS = 7;

const EXIT_OK = 0;
const EXIT_VIOLATIONS = 1;
const EXIT_USAGE = 2;
const EXIT_TOOL_FAILURE = 3;

/**
 * 動いている Node.js が、検査で使うパッケージの求める版に届いているかを見る。届いていなければ理由を返す。
 * 求める版は package.json の engines.node（「>=22.12.0」の形）から読む。読めない形なら確かめない。
 * 古い版のまま textlint を起動すると、構文の誤りなどの分かりにくいメッセージで止まるため、先に確かめる。
 */
function checkNodeVersion() {
  const { engines } = JSON.parse(readFileSync(join(EVALUATORS_DIR, "package.json"), "utf8"));
  const m = engines?.node?.match(/^>=\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?$/);
  if (!m) return null;
  const required = [m[1], m[2], m[3]].map((n) => Number(n ?? 0));
  const current = process.versions.node.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (current[i] > required[i]) return null;
    if (current[i] < required[i]) {
      return `検査には Node.js ${required.join(".")} 以上が要る（今の版は ${process.versions.node}）。Node.js を上げてから実行する`;
    }
  }
  return null;
}

/** 引数を読む。誤りがあれば error に理由を入れる。 */
function parseArgs(argv) {
  const args = { files: [], body: false, paper: false };
  for (const arg of argv) {
    if (arg === "-h" || arg === "--help") {
      args.help = true;
    } else if (arg === "--body") {
      args.body = true;
    } else if (arg === "--paper") {
      args.paper = true;
    } else if (arg.startsWith("-")) {
      args.error = `知らないオプション: ${arg}`;
      break;
    } else if (!args.files.includes(arg)) {
      args.files.push(arg);
    }
  }
  return args;
}

/**
 * コードブロックの中を除いた行を、行番号（1始まり）と組にして返す。
 * 囲み型（「```」「~~~」）と字下げ型（空行の後の4字以上の字下げ）の両方を除く。
 * 箇条書の続きの字下げは、字下げ型のコードブロックとして扱わない。
 */
function linesOutsideCode(text) {
  const out = [];
  let fence = null;
  let indented = false;
  let inList = false;
  let prevBlank = true;
  text.split(/\r?\n/).forEach((line, i) => {
    const blank = line.trim() === "";
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (m) {
      if (!fence) fence = m[1][0];
      else if (m[1][0] === fence) fence = null;
      prevBlank = false;
      return;
    }
    if (fence) return;
    const deep = /^( {4}|\t)/.test(line);
    if (!blank) {
      indented = deep && (indented || (prevBlank && !inList));
      if (/^\s*([-*+]|\d+[.)])\s/.test(line)) inList = true;
      else if (!deep && !/^\s/.test(line)) inList = false;
    }
    prevBlank = blank;
    if (!indented || blank) out.push({ line, number: i + 1 });
  });
  return out;
}

/** 括弧の外にある「、」で区切る。ルール名に含まれる括弧（「句点(。)と読点(、)」）の中では区切らない。 */
function splitNames(text) {
  const names = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "（") depth += 1;
    if (ch === ")" || ch === "）") depth -= 1;
    if (ch === "、" && depth === 0) {
      names.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) names.push(current.trim());
  return names;
}

/**
 * rules/*.md の各ルールの見出しと「判定」欄を読み、判定手段からルールIDへの対応表を作る。
 * 「判定：機械（textlint：a、b）」は、textlint：a と textlint：b の両方を同じルールIDに対応させる。
 */
function loadRules() {
  const rules = new Map();
  const checkers = new Map();
  const files = readdirSync(RULES_DIR)
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .sort()
    .map((f) => join(RULES_DIR, f));
  for (const path of files) {
    let current = null;
    for (const { line } of linesOutsideCode(readFileSync(path, "utf8"))) {
      const heading = line.match(/^### ([A-Z]+-\d{3}) (.+)$/);
      if (heading) {
        current = { id: heading[1], summary: heading[2], judge: null, severity: null, confidence: null, paperOnly: false, checkers: [] };
        rules.set(current.id, current);
        continue;
      }
      // 「重要度」と「確度」は、そのまま違反の severity と confidence に出す
      const grade = line.match(/^- (重要度|確度)：(.+)$/);
      if (grade && current) {
        current[grade[1] === "重要度" ? "severity" : "confidence"] = grade[2].trim();
        continue;
      }
      // 「適用：論文」のルールは、--paper を付けたときだけ使う
      if (current && /^- 適用：論文$/.test(line.trimEnd())) {
        current.paperOnly = true;
        continue;
      }
      const judge = line.match(/^- 判定：(.+)$/);
      if (!judge || !current) continue;
      const value = judge[1].trim();
      const open = value.indexOf("（");
      current.judge = open < 0 ? value : value.slice(0, open);
      if (open < 0 || !value.endsWith("）")) continue;
      // 括弧の中は行末の「）」までを取る。ルール名に全角の括弧が入ることがあるため
      let tool = null;
      for (const item of splitNames(value.slice(open + 1, -1))) {
        const m = item.match(/^(textlint|markdownlint|latex)：(.+)$/);
        if (m) {
          tool = m[1];
        }
        const name = m ? m[2] : item;
        if (!tool) continue;
        const key = `${tool}：${name}`;
        current.checkers.push(key);
        if (!checkers.has(key)) checkers.set(key, []);
        checkers.get(key).push(current.id);
      }
    }
  }
  return { rules, checkers };
}

const SPAWN_OPTIONS = { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 };

/**
 * 採点で使うパッケージを入れる場所を返す。インストールの方法（手動配置、npx skills add、プラグイン）に関わらず、
 * 利用者のキャッシュに置く。環境変数 DOCS_RULES_CACHE_DIR で変えられる。
 */
function cacheRoot() {
  if (process.env.DOCS_RULES_CACHE_DIR) return resolve(process.env.DOCS_RULES_CACHE_DIR);
  if (process.platform === "win32") return join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "docs-rules");
  if (process.platform === "darwin") return join(homedir(), "Library", "Caches", "docs-rules");
  return join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "docs-rules");
}

/** npm を実行する。インストール時のスクリプトは環境変数でも止める。 */
function runNpm(args, cwd) {
  const options = { ...SPAWN_OPTIONS, cwd, env: { ...process.env, npm_config_ignore_scripts: "true" } };
  if (process.platform !== "win32") return spawnSync("npm", args, options);
  // npm.cmd はバッチファイルで、シェルを通さないと起動できない。Node.js に同梱の npm の本体があれば、それを直接起動する
  const cli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (existsSync(cli)) return spawnSync(process.execPath, [cli, ...args], options);
  // 引数は固定の文字列だけで、文書のパスなど利用者の入力を含まないため、シェルを通しても安全である
  return spawnSync("npm.cmd", args, { ...options, shell: true });
}

/**
 * package-lock.json の版のとおりにパッケージを入れ、入れた場所を返す。入れてあれば何もしない。
 * 場所の名前にロックファイルのハッシュを含め、ロックファイルが変わったら別の場所に入れ直す。
 * 一時的な場所に入れてから名前を変えるため、並行して呼ばれても、入れかけの場所を使わない。
 * 使うたびに場所の更新日時を今にし、使わなくなった版の場所を消す目安にする。
 */
function ensurePackages() {
  const lock = readFileSync(join(EVALUATORS_DIR, "package-lock.json"));
  const hash = createHash("sha256").update(lock).digest("hex").slice(0, 16);
  const root = cacheRoot();
  const dir = join(root, `evaluators-${hash}`);
  if (existsSync(dir)) {
    touch(dir);
    return dir;
  }

  mkdirSync(root, { recursive: true });
  const work = mkdtempSync(join(root, `.installing-${hash}-`));
  try {
    copyFileSync(join(EVALUATORS_DIR, "package.json"), join(work, "package.json"));
    copyFileSync(join(EVALUATORS_DIR, "package-lock.json"), join(work, "package-lock.json"));
    const result = runNpm(["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"], work);
    if (result.status !== 0) {
      throw new Error(`採点で使うパッケージを入れられなかった: ${(result.stderr || result.error?.message || "").trim().split("\n")[0]}`);
    }
    try {
      renameSync(work, dir);
    } catch (e) {
      // 別のプロセスが先に入れ終えていれば、そちらを使う
      if (!existsSync(dir)) throw e;
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  touch(dir);
  // 別のロックファイルで入れたもののうち、CACHE_KEEP_DAYS 日より長く使っていないものを消す。
  // 別の版のスキルが並行して動いていると、その版の場所は使用中のため、すぐには消さない
  const limit = Date.now() - CACHE_KEEP_DAYS * 24 * 60 * 60 * 1000;
  for (const name of readdirSync(root)) {
    if (!name.startsWith("evaluators-") || name === basename(dir)) continue;
    const path = join(root, name);
    try {
      if (statSync(path).mtimeMs < limit) rmSync(path, { recursive: true, force: true });
    } catch {
      // 別のプロセスが先に消したときは何もしない
    }
  }
  return dir;
}

/** 場所の更新日時を今にする。更新できなくても採点は続ける。 */
function touch(path) {
  const now = new Date();
  try {
    utimesSync(path, now, now);
  } catch {
    // 読み取り専用のキャッシュなど、更新できない場所でも採点には差し支えない
  }
}

/** 入れたパッケージの、コマンドの本体のパスを返す。 */
function binPath(packagesDir, name) {
  const pkgDir = join(packagesDir, "node_modules", name);
  const { bin } = JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8"));
  return join(pkgDir, typeof bin === "string" ? bin : bin[name]);
}

/** パッケージのコマンドを Node.js で直接起動する。シェルを通さないため、文書のパスがコマンドとして解釈されない。 */
function runBin(packagesDir, name, args, cwd) {
  return spawnSync(process.execPath, [binPath(packagesDir, name), ...args], { ...SPAWN_OPTIONS, cwd });
}

/** 文書の行を取り出す。 */
function lineText(lines, number) {
  return lines[number - 1] ?? "";
}

/** シンボリックリンクを解いた実際のパスを返す。macOS の /tmp と /private/tmp のように、同じ文書を別の名前で指すことがあるため。 */
function realPath(path) {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/**
 * textlint を1回だけ起動してすべての文書を採点し、結果を docs-rules の形に直して各文書の violations に足す。
 * textlint は起動のたびに辞書などを読み込むため、文書ごとに起動すると遅い。
 */
async function runTextlint(docs, packagesDir, ruleIndex) {
  const args = [
    "--config",
    join(EVALUATORS_DIR, "textlintrc.json"),
    "--rulesdir",
    join(EVALUATORS_DIR, "custom-rules"),
    "--format",
    "json",
    ...docs.map((doc) => doc.file),
  ];
  const result = runBin(packagesDir, "textlint", args, EVALUATORS_DIR);
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    throw new Error(`textlint を実行できなかった: ${(result.stderr || result.error?.message || "").trim().split("\n")[0]}`);
  }
  const byPath = new Map(docs.map((doc) => [realPath(doc.file), doc]));
  let tokenize = null;
  for (const r of parsed) {
    const doc = byPath.get(realPath(r.filePath));
    if (!doc) throw new Error(`textlint の結果の文書を見分けられなかった: ${r.filePath}`);
    for (const message of r.messages) {
      if (message.ruleId === JTF_KANJI && isOfficialForm(message.message)) continue;
      if (message.ruleId === DOUBLED_JOSHI) {
        // 形態素解析は、この指摘があるときだけ読み込む
        tokenize ??= createRequire(join(packagesDir, "package.json"))("kuromojin").tokenize;
        if (await crossesPredicate(tokenize, doc.source, message)) continue;
      }
      doc.violations.push(toViolation(message, doc.source, doc.lines, ruleIndex));
    }
  }
}

const DOUBLED_JOSHI = "ja-technical-writing/no-doubled-joshi";
const JTF_KANJI = "jtf-style/2.1.2.漢字";

// jtf-style/2.1.2.漢字 が常用漢字表にないとして指摘するが、実際には外さなくてよい字。
// 「𠮟」「塡」「剝」「頰」は常用漢字表の本表の字体で、jtf-style の表は許容字体（「叱」「填」「剥」「頬」）しか持たない。
// 「〇」は伏せ字や漢数字のゼロに使う記号で、漢字として数えない
const OFFICIAL_FORMS = new Set(["𠮟", "塡", "剝", "頰", "〇"]);

/** jtf-style/2.1.2.漢字 の指摘の文字が、外さなくてよい字（OFFICIAL_FORMS）かを見る（NOT-047）。 */
function isOfficialForm(text) {
  const ch = text.match(/「(.+?)」は「常用漢字表」外/)?.[1];
  return ch !== undefined && OFFICIAL_FORMS.has(ch);
}
const PREDICATE_POS = new Set(["動詞", "形容詞", "助動詞"]);

/**
 * no-doubled-joshi の指摘のうち、前の同じ助詞との間に述語（動詞、形容詞、助動詞）があるものを見分ける（#67）。
 * 「表示が崩れる不具合が見つかった」の二つの「が」は、別々の述語に掛かる自然な文のため、GRM-005 の違反にしない。
 * 前の助詞は、指摘の位置から文の頭（「。」「！」「？」か改行の後ろ）までの間で探す。続けて出る助詞は一つにまとめて比べる。
 * 形容動詞の語尾の「に」（「密接に関わる」）は助詞として数えない。
 */
async function crossesPredicate(tokenize, source, message) {
  const joshi = message.message.match(/助詞 "(.+?)" がみつかりました/)?.[1];
  const start = message.range?.[0] ?? message.index;
  if (!joshi || start === undefined) return false;
  let from = start;
  while (from > 0 && !"。！？\n".includes(source[from - 1])) from -= 1;
  const tokens = await tokenize(source.slice(from, start));
  // 指摘された「に」が形容動詞の語尾なら、助詞の連続ではない
  if (joshi === "に" && (await isAdjectivalNoun(tokenize, tokens.at(-1)))) return true;
  let predicateSeen = false;
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    if (tokens[i].pos === "助詞") {
      let k = i;
      while (k > 0 && tokens[k - 1].pos === "助詞") k -= 1;
      const matched = tokens.slice(k, i + 1).map((t) => t.surface_form).join("") === joshi;
      if (matched && !(joshi === "に" && (await isAdjectivalNoun(tokenize, tokens[k - 1])))) return predicateSeen;
      i = k;
    } else if (PREDICATE_POS.has(tokens[i].pos)) {
      predicateSeen = true;
    }
  }
  return false;
}

/**
 * 「に」の前の語が、形容動詞の語幹（「密接」「適切」）かを見る。
 * 文の中では「生活に密接に」の「密接」をサ変名詞と解析することがあるため、語に「に」を付けて単独で解析し直す。
 */
async function isAdjectivalNoun(tokenize, token) {
  if (!token || token.pos !== "名詞") return false;
  if (token.pos_detail_1 === "形容動詞語幹" || token.pos_detail_2 === "形容動詞語幹") return true;
  const alone = await tokenize(`${token.surface_form}に`);
  return alone.length === 2 && alone[1].pos_detail_1 === "副詞化";
}

/** textlint のルールIDを、「判定」欄に書く名前に直す。 */
function textlintName(ruleId) {
  if (ruleId.startsWith("ja-technical-writing/")) return ruleId.slice("ja-technical-writing/".length);
  if (ruleId.startsWith("ja-spacing/")) return ruleId.slice("ja-spacing/".length);
  if (ruleId.startsWith("jtf-style/") || ruleId === "prh") return ruleId;
  // --rulesdir で読み込んだ自前のルール（custom-rules/<名前>.js）
  return `docs-rules/${ruleId}`;
}

/** textlint の1件の指摘を、採点結果の1件にする。 */
function toViolation(message, source, lines, ruleIndex) {
  const name = textlintName(message.ruleId);
  const checker = `textlint：${name}`;
  let ruleId = null;
  if (name === "prh") {
    // prh の辞書の項目には prh: <ルールID> を書いてあり、メッセージの最終行に出る
    const last = message.message.trim().split("\n").pop();
    ruleId = /^[A-Z]+-\d{3}$/.test(last) ? last : null;
  } else {
    const ids = ruleIndex.checkers.get(checker);
    ruleId = ids ? ids[0] : null;
    // ja-no-redundant-expressionはFW-001とFW-002の両方に当たる。「〜を行う」の辞書の指摘は、FW-002として返す
    if (name === "ja-no-redundant-expression" && /行う"は冗長/.test(message.message) && ids?.includes("FW-002")) ruleId = "FW-002";
  }
  const rule = ruleId ? ruleIndex.rules.get(ruleId) : null;
  let excerpt;
  let fix;
  let start;
  if (message.fix) {
    start = message.fix.range[0];
    excerpt = source.slice(message.fix.range[0], message.fix.range[1]);
    fix = `「${excerpt}」→「${message.fix.text}」`;
  } else {
    const [rangeStart, rangeEnd] = message.range ?? [message.index, message.index + 1];
    start = rangeStart;
    excerpt =
      rangeEnd - rangeStart > 1
        ? source.slice(rangeStart, rangeEnd)
        : lineText(lines, message.line).slice(message.column - 1, message.column + 19);
    // 直し方の候補がないときは、ルールの要約を直し方として返す。対応するルールがないときは、ツールのメッセージを返す
    fix = rule ? rule.summary : message.message.split("\n")[0];
  }
  // 該当箇所の桁（1始まり）。行の中で同じ文字列が複数あるときに、どれを指すかを区別する
  const column = start - source.lastIndexOf("\n", start - 1);
  // prh のメッセージは最終行にルールIDが入るため、1行目だけを返す
  const text = message.message.split("\n")[0].trim();
  return withGrade({ rule_id: ruleId, line: message.line, column, excerpt, fix, message: text, judge: "機械", checker }, rule);
}

/** 違反に、ルールの重要度と確度を足す。対応するルールがないときは null にする。 */
function withGrade(violation, rule) {
  return { ...violation, severity: rule?.severity ?? null, confidence: rule?.confidence ?? null };
}

/**
 * markdownlint-cli2 を実行し、結果を docs-rules の形に直して各文書の violations に足す。
 * 文書のあるディレクトリで、ファイル名だけを渡して起動する。同じディレクトリの文書は1回の起動にまとめる。
 * body が真なら、IssueやPRの本文として採点し、MD041（文書が見出し1で始まらない）を違反にしない。
 * 本文の題名は別の欄にあり、テンプレートの見出しが「##」から始まるため。
 */
function runMarkdownlint(docs, packagesDir, ruleIndex, { body = false } = {}) {
  const byDir = new Map();
  for (const doc of docs) {
    const dir = dirname(doc.file);
    if (!byDir.has(dir)) byDir.set(dir, new Map());
    byDir.get(dir).set(basename(doc.file), doc);
  }
  for (const [dir, byName] of byDir) {
    const args = [
      "--config",
      join(EVALUATORS_DIR, "docs-rules.markdownlint-cli2.jsonc"),
      // 「#」や「!」で始まる名前をグロブとして読ませないため、「:」を付けて文字どおりのパスとして渡す
      ...[...byName.keys()].map((name) => `:${name}`),
    ];
    const result = runBin(packagesDir, "markdownlint-cli2", args, dir);
    if (result.status !== 0 && result.status !== 1) {
      throw new Error(`markdownlint-cli2 を実行できなかった: ${(result.stderr || result.error?.message || "").trim().split("\n")[0]}`);
    }
    for (const raw of (result.stderr || "").split("\n")) {
      const m = raw.match(/^(.+?):(\d+)(?::(\d+))? (?:error|warning) (MD\d{3})\/\S+ (.+)$/);
      if (!m) continue;
      const [, name, lineNo, column, md, description] = m;
      if (body && md === "MD041") continue;
      const doc = byName.get(name);
      if (!doc) throw new Error(`markdownlint-cli2 の結果の文書を見分けられなかった: ${name}`);
      const checker = `markdownlint：${md}`;
      const ids = ruleIndex.checkers.get(checker);
      const ruleId = ids ? ids[0] : null;
      const rule = ruleId ? ruleIndex.rules.get(ruleId) : null;
      const text = lineText(doc.lines, Number(lineNo));
      if (md === "MD034" && column && isExampleEmail(text, Number(column) - 1)) continue;
      doc.violations.push(
        withGrade(
          {
            rule_id: ruleId,
            line: Number(lineNo),
            column: column ? Number(column) : 1,
            excerpt: column ? text.slice(Number(column) - 1, Number(column) + 19) : text.slice(0, 20),
            fix: rule ? rule.summary : description,
            message: description,
            judge: "機械",
            checker,
          },
          rule
        )
      );
    }
  }
}

// 例示用に予約されたドメイン（RFC 2606、RFC 6761と、JPRSの予約）
const EXAMPLE_DOMAIN = /(?:^|\.)(?:example\.(?:com|net|org|jp)|[^.]+\.example)$/i;

/**
 * MD034（URLの直書き）の指摘のうち、書式の例として示したメールアドレスを見分ける（#90）。
 * かぎ括弧の中にあるものと、例示用のドメインのものは、リンクにする文字列ではないため MKD-010 の違反にしない。
 */
function isExampleEmail(text, index) {
  const m = text.slice(index).match(/^[^\s「」『』<>()（）]+@([^\s「」『』<>()（）]+?)(?=[\s「」『』<>()（）]|$)/);
  if (!m) return false;
  const before = text.slice(0, index);
  const inQuote = before.lastIndexOf("「") > before.lastIndexOf("」");
  return inQuote || EXAMPLE_DOMAIN.test(m[1]);
}

/**
 * 同じルールIDで同じ箇所（行と桁）を指す違反を1件にまとめる。
 * 複数の判定手段が同じ箇所を指摘したとき（文末の「．」を ja-no-mixed-period と docs-rules/not-002 の両方が指摘するなど）、
 * 同じ違反を2回数えないため。直し方の候補（「A」→「B」）を返した方を残す。
 */
function mergeDuplicates(violations) {
  const kept = new Map();
  const out = [];
  for (const v of violations) {
    if (!v.rule_id || v.line === null) {
      out.push(v);
      continue;
    }
    const key = `${v.rule_id}:${v.line}:${v.column}`;
    const prev = kept.get(key);
    if (prev === undefined) {
      kept.set(key, out.length);
      out.push(v);
    } else if (!out[prev].fix.includes("」→「") && v.fix.includes("」→「")) {
      out[prev] = v;
    }
  }
  return out;
}

/**
 * 論文の書式として正しい箇所の行番号を返す。--paper のときに、表記と文体のルールの指摘を外すために使う。
 * - references：参考文献の節の行。著者名や題目を「.」「,」で区切る形は、投稿先が決めている
 * - captions：図表のキャプションの行（「図1：概要」）。句点を付けない
 */
function paperLines(text) {
  const references = new Set();
  const captions = new Set();
  let depth = 0;
  for (const { line, number } of linesOutsideCode(text)) {
    const heading = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading && (depth === 0 || heading[1].length <= depth)) {
      const name = heading[2].replace(/^第?[0-9]+(?:\.[0-9]+)*[章節.]?\s*/, "");
      depth = /^(?:参考文献|引用文献|文献|references|bibliography)$/i.test(name) ? heading[1].length : 0;
    } else if (depth > 0) {
      references.add(number);
    }
    if (/^\s*[図表]\s*(?:[A-Z][.-]?)?[0-9]+(?:[.-][0-9]+)*(?:[：:．.。\s]|$)/.test(line)) captions.add(number);
  }
  return { references, captions };
}

/** 論文の書式として正しい箇所への指摘かを見る。論文だけのルールとMarkdown記法のルールの指摘は外さない。 */
function isPaperFormat(violation, { references, captions }) {
  if (references.has(violation.line) && /^(?:NOT|GRM|FW)-/.test(violation.rule_id ?? "")) return true;
  return captions.has(violation.line) && violation.checker === "textlint：ja-no-mixed-period";
}

/**
 * LaTeXの原稿では使わないルールかを見る。Markdown記法のルールと、図表の番号のルールである。
 * 図表の番号はLaTeXが付けるため、重複や飛びは起きない（PCK-003）。
 */
function isMarkdownOnly(rule) {
  return rule.id.startsWith("MKD-") || rule.id === "PCK-003";
}

/**
 * プレーンテキストの文書で外す指摘かを見る。Markdown記法のルールの指摘と、対応するルールのない markdownlint の指摘である。
 * markdownlint でも記法以外のルール（MD026）の指摘は残す。
 */
function isMarkdownNotation(violation) {
  if (violation.rule_id) return violation.rule_id.startsWith("MKD-");
  return violation.checker.startsWith("markdownlint：");
}

/**
 * textlint に渡す文書を返す。textlint は「.TXT」のように大文字を含む拡張子を読み飛ばすため、
 * 小文字の拡張子で写しを作る。指摘は元の文書の violations に足す。
 */
function textlintTarget(doc, file) {
  writeFileSync(file, doc.source);
  return { ...doc, file };
}

/** LaTeXの原稿から本文を取り出してファイルに書き、textlint に渡す文書を返す。 */
function extractText(doc, file) {
  const extracted = toText(doc.source);
  writeFileSync(file, extracted.text);
  return { file, source: extracted.text, lines: extracted.text.split("\n"), violations: [], ...extracted };
}

/**
 * 取り出した本文への textlint の指摘を、元の原稿の行と桁に直す。
 * LaTeXのソースを直接見て判定するルールと、LaTeXの原稿では使わないルールの指摘は外す。
 */
function restorePositions(extracted, ruleIndex) {
  const format = { references: new Set(), captions: extracted.captions };
  return extracted.violations
    .filter((v) => {
      const rule = ruleIndex.rules.get(v.rule_id);
      if (rule && (isMarkdownOnly(rule) || rule.checkers.some((c) => c.startsWith("latex：")))) return false;
      return !isPaperFormat(v, format);
    })
    .map((v) => ({ ...v, ...extracted.locate(v.line, v.column) }));
}

/** LaTeXのソースを直接見て検査し、結果を docs-rules の形にする。 */
function runLatex(doc, project, ruleIndex) {
  return checkLatex(doc.source, project).map((found) => {
    const rule = ruleIndex.rules.get(found.rule_id);
    const { rule_id, line, column, excerpt, message } = found;
    return withGrade({ rule_id, line, column, excerpt, fix: rule.summary, message, judge: "機械", checker: `latex：${rule_id.toLowerCase()}` }, rule);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.files.length === 0 || args.error) {
    if (args.error) process.stderr.write(`${args.error}\n`);
    process.stderr.write("使い方: node score.mjs [--body] [--paper] <文書のパス>...\n");
    process.stderr.write("  --body  IssueやPRの本文として検査する。文書が見出し1で始まらなくても指摘しない\n");
    process.stderr.write("  --paper 論文として検査する。論文だけのルール（rules/paper.md）を足す。.texの原稿では、付けなくても足す\n");
    return args.help ? EXIT_OK : EXIT_USAGE;
  }
  // Node.js が古いと textlint を実行できないため、ツールを実行できなかったときと同じ終了コードで止める
  const tooOld = checkNodeVersion();
  if (tooOld) {
    process.stderr.write(`${tooOld}\n`);
    return EXIT_TOOL_FAILURE;
  }
  const docs = [];
  for (const arg of args.files) {
    const file = resolve(arg);
    if (!existsSync(file)) {
      process.stderr.write(`文書が見つからない: ${arg}\n`);
      return EXIT_USAGE;
    }
    if (!statSync(file).isFile()) {
      process.stderr.write(`文書のパスがファイルではない: ${arg}\n`);
      return EXIT_USAGE;
    }
    let source;
    try {
      source = readFileSync(file, "utf8");
    } catch (e) {
      process.stderr.write(`文書を読めない: ${arg}（${e.code ?? e.message}）\n`);
      return EXIT_USAGE;
    }
    docs.push({ arg, file, tex: /\.tex$/i.test(file), txt: /\.txt$/i.test(file), source,lines: source.split(/\r?\n/), violations: [] });
  }
  const ruleIndex = loadRules();
  const texDocs = docs.filter((doc) => doc.tex);
  const markdownDocs = docs.filter((doc) => !doc.tex);

  let workDir = null;
  try {
    const packagesDir = ensurePackages();
    const needsCopy = (doc) => doc.txt && !doc.file.endsWith(".txt");
    if (texDocs.length > 0 || markdownDocs.some(needsCopy)) workDir = mkdtempSync(join(tmpdir(), "docs-rules-work-"));
    const extracted = texDocs.map((doc, i) => extractText(doc, join(workDir, `${i}.md`)));
    const targets = markdownDocs.map((doc, i) => (needsCopy(doc) ? textlintTarget(doc, join(workDir, `${i}.txt`)) : doc));
    await runTextlint([...targets, ...extracted], packagesDir, ruleIndex);
    runMarkdownlint(markdownDocs, packagesDir, ruleIndex, { body: args.body });
    const projects = loadProjects(texDocs);
    texDocs.forEach((doc, i) => {
      doc.violations = [...restorePositions(extracted[i], ruleIndex), ...runLatex(doc, projects.get(doc), ruleIndex)];
    });
    for (const note of new Set([...projects.values()].flatMap((p) => p.notes))) process.stderr.write(`${note}\n`);
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return EXIT_TOOL_FAILURE;
  } finally {
    if (workDir) rmSync(workDir, { recursive: true, force: true });
  }

  const results = docs.map((doc) => {
    // 機械判定のルールのうち、判定手段が「判定」欄に書いてあるものを、採点したルールとする
    const checked = [];
    const skipped = [];
    for (const rule of ruleIndex.rules.values()) {
      if (rule.judge !== "機械" || (rule.paperOnly && !args.paper && !doc.tex)) continue;
      if (doc.txt && rule.id.startsWith("MKD-")) continue;
      if (rule.checkers.length === 0) {
        skipped.push({ rule_id: rule.id, reason: "「判定」欄に判定手段が書いていない" });
      } else if (doc.tex ? !isMarkdownOnly(rule) : rule.checkers.some((c) => !c.startsWith("latex："))) {
        checked.push(rule.id);
      }
    }
    checked.sort();

    // textlint は custom-rules/ のルールをすべて動かすため、論文だけのルールの指摘は、ここで外す。LaTeXの原稿では、外す指摘をすでに外してある
    const paper = args.paper && !doc.tex ? paperLines(doc.source) : null;
    const applied = doc.violations.filter((v) => (paper ? !isPaperFormat(v, paper) : doc.tex || !ruleIndex.rules.get(v.rule_id)?.paperOnly));
    const violations = mergeDuplicates(doc.txt ? applied.filter((v) => !isMarkdownNotation(v)) : applied);
    violations.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
    return {
      file: doc.arg,
      checked_rules: checked,
      skipped_rules: skipped,
      violations,
    };
  });
  // 文書が一つのときは、従来どおり結果のオブジェクトを一つ返す
  const output = results.length === 1 ? results[0] : results;
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
  return results.some((r) => r.violations.length > 0) ? EXIT_VIOLATIONS : EXIT_OK;
}

process.exitCode = await main();
