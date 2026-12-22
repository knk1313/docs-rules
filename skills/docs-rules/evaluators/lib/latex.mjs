// LaTeXの原稿（.tex）を検査するための部品。score.mjs が使う。
// - toText：本文を取り出し、textlint に渡せる文書にする。取り出した文字ごとに、元の位置を覚えておく
// - loadProjects、checkLatex：図表、参照、引用、文献など、LaTeXのソースから直接分かることを検査する
// LaTeXを実行せず、マクロも展開しない。自前のマクロで図表や引用を書いた箇所は、見分けられない。
// Node.js の標準モジュールだけで書く。

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import paperHelpers from "./paper-helpers.js";

const { METHOD_HEADING, decimalsOf, missingInReference } = paperHelpers;

// 本文の中の数式、引用、参照などを置き換える文字列。インラインのコードは、textlint のルールが見ない
const PLACEHOLDER = "`…`";

const MATH_ENVS = /^(?:equation|align|alignat|gather|multline|eqnarray|displaymath|math|flalign)\*?$/;
const TABLE_ENVS = /^(?:tabular|tabularx|tabulary|longtable)\*?$/;
const SKIP_ENVS = /^(?:tabular|tabularx|tabulary|longtable|verbatim|Verbatim|lstlisting|minted|tikzpicture|thebibliography|algorithm|algorithmic|comment|filecontents)\*?$/;
const LIST_ENVS = /^(?:itemize|enumerate|description)\*?$/;
const HEADINGS = { part: 1, chapter: 1, section: 2, subsection: 3, subsubsection: 4, paragraph: 5, subparagraph: 6 };
// 引数を本文として読まないコマンド
const DROP_ARGS = new Set(
  ("label vspace hspace vskip hskip includegraphics input include subfile bibliography bibliographystyle addbibresource printbibliography usepackage " +
    "pagestyle thispagestyle pagenumbering setcounter addtocounter setlength addtolength newcommand renewcommand providecommand def " +
    "DeclareMathOperator nocite index graphicspath captionsetup fontsize rule hypersetup definecolor color date cline cmidrule footnotemark")
    .split(" ")
);
// 引数のない、見た目だけのコマンド
const LAYOUT = new Set(
  ("noindent indent centering raggedright raggedleft clearpage cleardoublepage newpage pagebreak linebreak newline maketitle tableofcontents listoffigures listoftables " +
    "appendix tiny scriptsize footnotesize small normalsize large Large LARGE huge Huge bf it rm sf tt em sc bfseries itshape rmfamily sffamily ttfamily " +
    "mdseries upshape scshape selectfont hline toprule midrule bottomrule quad qquad hfill vfill smallskip medskip bigskip protect relax onecolumn twocolumn")
    .split(" ")
);
// 初めの引数の数だけ読み飛ばし、残りを本文として読むコマンド
const SKIP_FIRST = { href: 1, textcolor: 1, colorbox: 1, scalebox: 1, raisebox: 1, rotatebox: 1, resizebox: 2, parbox: 1, multicolumn: 2, multirow: 2 };
const CODE_LIKE = /^(?:url|path|texttt|num|SI|si|qty|unit|ang|ensuremath|SIrange|numrange)$/;
const CITE = /^(?!no)[A-Za-z]*[cC]ite(?!style)[A-Za-z]*$/;
const REF = /^[A-Za-z]*ref$/;

/** コメントを、同じ長さの空白に置き換える。位置を変えない。「\%」とURLの中の「%」は残す。 */
function maskComments(source) {
  return source.replace(/\\(?:url|path|href)\{[^}\n]*\}|\\[\s\S]|%[^\n]*/g, (m) => (m[0] === "%" ? " ".repeat(m.length) : m));
}

/** src[i] の括弧に対応する閉じ括弧の位置を返す。なければ -1。 */
function closing(src, i, end = src.length) {
  const open = src[i];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let braces = 0;
  for (let k = i; k < end; k += 1) {
    if (src[k] === "\\") {
      k += 1;
      continue;
    }
    // 「[」の中の「{…}」は、中の「]」を閉じ括弧と数えない
    if (open === "[" && src[k] === "{") braces += 1;
    else if (open === "[" && src[k] === "}") braces -= 1;
    else if (braces === 0 && src[k] === open) depth += 1;
    else if (braces === 0 && src[k] === close) {
      depth -= 1;
      if (depth === 0) return k;
    }
  }
  return -1;
}

/** i から続く「[…]」と「{…}」を読み、{ kind, start, end } の並びと、その後の位置を返す。start と end は括弧の中身の範囲。 */
function readArgs(src, i, end = src.length) {
  const args = [];
  let k = i;
  while (k < end && (src[k] === "[" || src[k] === "{")) {
    const close = closing(src, k, end);
    if (close < 0) break;
    args.push({ kind: src[k], start: k + 1, end: close });
    k = close + 1;
  }
  return { args, next: k };
}

/** 位置 i の「\begin{名前}」に対応する「\end{名前}」を探す。返す値は、中身の終わりと、\end の後の位置。 */
function matchEnv(src, name, from, end = src.length) {
  const escaped = name.replace(/\*/g, "\\*");
  const pattern = new RegExp(`\\\\(begin|end)\\{${escaped}\\}`, "g");
  pattern.lastIndex = from;
  let depth = 1;
  for (let m = pattern.exec(src); m && m.index < end; m = pattern.exec(src)) {
    depth += m[1] === "begin" ? 1 : -1;
    if (depth === 0) return { bodyEnd: m.index, end: m.index + m[0].length };
  }
  return { bodyEnd: end, end };
}

/** 名前が pattern に合う環境を { name, start, bodyStart, bodyEnd, end } の並びで返す。 */
function environments(src, pattern) {
  const out = [];
  for (const m of src.matchAll(/\\begin\{([^}\n]+)\}/g)) {
    if (!pattern.test(m[1])) continue;
    const bodyStart = m.index + m[0].length;
    out.push({ name: m[1], start: m.index, bodyStart, ...matchEnv(src, m[1], bodyStart) });
  }
  return out;
}

/** 位置を、行と桁（どちらも1始まり）にする関数を作る。 */
function positioner(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) if (source[i] === "\n") starts.push(i + 1);
  return (index) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (starts[mid] <= index) low = mid;
      else high = mid - 1;
    }
    return { line: low + 1, column: index - starts[low] + 1 };
  };
}

/**
 * 本文を取り出して、Markdownの形の文書にする。
 * 見出しは「#」、箇条書は「-」にし、数式、引用、参照、コードは PLACEHOLDER に置き換える。表、図、文献の一覧は除く。
 * 脚注は、文の途中に入ると前後の文が切れるため、文書の最後に段落として置く。
 * 返す値：text（文書）、captions（キャプションの行番号）、locate(行, 桁)（元の原稿の行と桁）
 */
export function toText(source) {
  const src = maskComments(source);
  const lines = [];
  const captions = new Set();
  const footnotes = [];
  let current = { text: "", map: [] };
  let caption = false;
  let listDepth = 0;

  const emit = (text, index, verbatim = false) => {
    for (let k = 0; k < text.length; k += 1) current.map.push(verbatim ? index + k : index);
    current.text += text;
  };
  const flush = () => {
    if (current.text.trim() !== "") {
      lines.push(current);
      if (caption) captions.add(lines.length);
    }
    current = { text: "", map: [] };
  };
  /** 段落を切る。 */
  const breakParagraph = () => {
    flush();
    if (lines.length > 0 && lines.at(-1).text !== "") lines.push({ text: "", map: [] });
  };
  const placeholder = (index) => {
    if (!current.text.endsWith(PLACEHOLDER)) emit(PLACEHOLDER, index);
  };
  const skipSpace = (i, end) => {
    let k = i;
    while (k < end && (src[k] === " " || src[k] === "\t")) k += 1;
    return k;
  };

  /** 「\名前」を処理し、次に読む位置を返す。i は「\」の位置、j は名前の後の位置。 */
  function command(name, i, j, end) {
    const base = name.replace(/\*$/, "");
    if (base === "begin") {
      const { args } = readArgs(src, j, end);
      if (args.length === 0) return j;
      const env = src.slice(args[0].start, args[0].end);
      const bodyStart = args[0].end + 1;
      if (MATH_ENVS.test(env)) {
        placeholder(i);
        return matchEnv(src, env, bodyStart, end).end;
      }
      breakParagraph();
      if (SKIP_ENVS.test(env)) return matchEnv(src, env, bodyStart, end).end;
      if (LIST_ENVS.test(env)) listDepth += 1;
      return readArgs(src, bodyStart, end).next;
    }
    if (base === "end") {
      const { args, next } = readArgs(src, j, end);
      if (args.length > 0 && LIST_ENVS.test(src.slice(args[0].start, args[0].end))) listDepth = Math.max(0, listDepth - 1);
      breakParagraph();
      return next;
    }
    if (base === "verb" || (base === "lstinline" && src[j] !== "{" && src[j] !== "[")) {
      const close = src.indexOf(src[j], j + 1);
      placeholder(i);
      return close < 0 ? j : close + 1;
    }
    if (base === "item") {
      flush();
      emit(`${"  ".repeat(Math.max(0, listDepth - 1))}- `, i);
      return skipSpace(src[j] === "[" ? readArgs(src, j, end).args[0].end + 1 : j, end);
    }
    if (base === "par") {
      breakParagraph();
      return j;
    }
    if (LAYOUT.has(base)) return skipSpace(j, end);

    const { args, next } = readArgs(src, j, end);
    const groups = args.filter((a) => a.kind === "{");
    if (HEADINGS[base] && groups.length > 0) {
      breakParagraph();
      emit(`${"#".repeat(HEADINGS[base])} `, i);
      walk(groups[0].start, groups[0].end);
      breakParagraph();
      return groups[0].end + 1;
    }
    if (/^(?:sub)?caption(?:of)?$/.test(base) && groups.length > 0) {
      const body = base === "captionof" ? (groups[1] ?? groups[0]) : groups[0];
      breakParagraph();
      caption = true;
      walk(body.start, body.end);
      breakParagraph();
      caption = false;
      return body.end + 1;
    }
    if (/^footnote(?:text)?$/.test(base) && groups.length > 0) {
      footnotes.push(groups[0]);
      return groups[0].end + 1;
    }
    if (DROP_ARGS.has(base)) return next;
    if (CITE.test(base) || REF.test(base) || base === "lstinline" || CODE_LIKE.test(base)) {
      placeholder(i);
      return next;
    }
    if (groups.length === 0) {
      // 引数のない知らないコマンドは、語を表す自前のマクロ（「\ours」）とみなす
      placeholder(i);
      return skipSpace(next, end);
    }
    for (const g of groups.slice(SKIP_FIRST[base] ?? 0)) walk(g.start, g.end);
    return next;
  }

  /** src の from から end までを読む。 */
  function walk(from, end) {
    let i = from;
    while (i < end) {
      const ch = src[i];
      if (ch === "\n") {
        const lineStart = source.lastIndexOf("\n", i - 1) + 1;
        const blank = source.slice(lineStart, i).trim() === "";
        if (blank) breakParagraph();
        else flush();
        i += 1;
      } else if (ch === "\\") {
        const word = src.slice(i + 1, i + 60).match(/^[A-Za-z@]+\*?/)?.[0];
        const next = src[i + 1] ?? "";
        if (word) {
          i = Math.max(command(word, i, i + 1 + word.length, end), i + 1);
        } else if (next === "(" || next === "[") {
          const close = src.indexOf(next === "(" ? "\\)" : "\\]", i + 2);
          placeholder(i);
          i = close < 0 ? end : close + 2;
        } else if (next === "\\") {
          i += 2;
          if (src[i] === "*") i += 1;
          if (src[i] === "[") i = readArgs(src, i, end).args[0]?.end + 1 || i + 1;
        } else {
          // 「\%」「\_」などの記号は、Markdownでも同じ書き方で文字になる
          if (/[%&_#${}]/.test(next)) emit(`\\${next}`, i, true);
          i += 2;
        }
      } else if (ch === "$") {
        const mark = src[i + 1] === "$" ? "$$" : "$";
        let close = src.indexOf(mark, i + mark.length);
        while (close > 0 && src[close - 1] === "\\") close = src.indexOf(mark, close + 1);
        placeholder(i);
        i = close < 0 ? end : close + mark.length;
      } else if (ch === "~") {
        if (/[A-Za-z0-9.]/.test(src[i - 1] ?? "") && /[A-Za-z0-9]/.test(src[i + 1] ?? "")) emit(" ", i);
        i += 1;
      } else if (ch === "`" || ch === "'") {
        const double = src[i + 1] === ch;
        emit(double ? '"' : "'", i);
        i += double ? 2 : 1;
      } else if (ch === "{" || ch === "}" || ch === "\r") {
        i += 1;
      } else if (current.text === "" && (ch === " " || ch === "\t")) {
        i += 1;
      } else {
        // Markdownの記法として読まれる文字に「\」を付ける
        if (ch === "*" || ch === "<" || (current.text === "" && /[#+\->=|]/.test(ch))) emit("\\", i);
        emit(ch, i);
        i += 1;
      }
    }
  }

  const begin = src.match(/\\begin\{document\}/);
  const start = begin ? begin.index + begin[0].length : 0;
  const stop = src.indexOf("\\end{document}", start);
  walk(start, stop < 0 ? src.length : stop);
  listDepth = 0;
  // 脚注の中の脚注も拾うため、並びが伸びてもよい形で回す
  for (let k = 0; k < footnotes.length; k += 1) {
    breakParagraph();
    walk(footnotes[k].start, footnotes[k].end);
  }
  flush();

  const position = positioner(source);
  return {
    text: `${lines.map((l) => l.text).join("\n")}\n`,
    captions,
    locate(line, column) {
      const map = lines[line - 1]?.map ?? [];
      return position(map[column - 1] ?? map.at(-1) ?? 0);
    },
  };
}

/** BibTeXの項目を、キーから { type, fields } への対応にする。 */
function parseBib(text) {
  const entries = new Map();
  for (const m of text.matchAll(/@([A-Za-z]+)\s*\{\s*([^,\s{}]+)\s*,/g)) {
    const type = m[1].toLowerCase();
    if (type === "string" || type === "comment" || type === "preamble") continue;
    const end = closing(text, text.indexOf("{", m.index));
    const body = text.slice(m.index + m[0].length, end < 0 ? text.length : end);
    const fields = {};
    let i = 0;
    while (i < body.length) {
      const field = body.slice(i).match(/^[\s,]*([A-Za-z][\w-]*)\s*=\s*/);
      if (!field) break;
      i += field[0].length;
      let stop;
      if (body[i] === "{") {
        const close = closing(body, i);
        stop = close < 0 ? body.length : close + 1;
      } else if (body[i] === '"') {
        const close = body.indexOf('"', i + 1);
        stop = close < 0 ? body.length : close + 1;
      } else {
        stop = i + body.slice(i).match(/^[^,\n]*/)[0].length;
      }
      // 「"a" # b」のようにつないだ値は、後ろを読み飛ばす
      fields[field[1].toLowerCase()] = body.slice(i, stop).replace(/^[{"]|[}"]$/g, "").trim();
      i = stop + body.slice(stop).match(/^[^,]*/)[0].length;
    }
    entries.set(m[2], { type, fields });
  }
  return entries;
}

/** BibTeXの項目に足りないものの名前を返す。ページは、論文誌、会議、論文集の章だけで見る。 */
function missingInBib({ type, fields }) {
  const has = (...names) => names.some((n) => fields[n]);
  // crossref の先にある項目は追わない
  if (has("crossref", "xref")) return [];
  const missing = [];
  if (!has("author", "editor", "organization", "institution", "key")) missing.push("著者");
  if (!has("title")) missing.push("題目");
  if (type === "article" && !has("journal", "journaltitle")) missing.push("論文誌の名前");
  if (/^(?:inproceedings|conference)$/.test(type) && !has("booktitle", "eventtitle")) missing.push("会議の名前");
  const preprint = has("eprint", "archiveprefix") || /arxiv/i.test(`${fields.journal ?? ""}${fields.journaltitle ?? ""}${fields.booktitle ?? ""}`);
  if (/^(?:article|inproceedings|conference|incollection)$/.test(type) && !preprint && !has("pages", "eid", "articleno")) missing.push("ページ");
  if (!has("year", "date")) missing.push("出版年");
  return missing;
}

/** \input などで指すファイルを探す。基準は、文書の本体のディレクトリと、書いてあるファイルのディレクトリ。 */
function findFile(name, extension, dirs) {
  for (const dir of dirs) {
    for (const candidate of [name, `${name}${extension}`]) {
      const path = resolve(dir, candidate);
      if (path.endsWith(extension) && existsSync(path)) return path;
    }
  }
  return null;
}

/** 本体のファイルから \input、\include、\subfile をたどり、原稿の全体を集める。 */
function loadProject(rootFile, rootSource) {
  const project = { files: new Map(), complete: /\\begin\{document\}/.test(maskComments(rootSource)), notes: [] };
  const rootDir = dirname(rootFile);
  const visit = (file, source) => {
    const src = maskComments(source);
    project.files.set(file, src);
    for (const m of src.matchAll(/\\(?:input|include|subfile)\{([^}]+)\}/g)) {
      const path = findFile(m[1].trim(), ".tex", [rootDir, dirname(file)]);
      if (!path) {
        // 足りないファイルに参照や引用があるかもしれないため、突き合わせをしない
        project.complete = false;
        project.notes.push(`読み込むファイルが見つからないため、参照と引用の突き合わせを省く: ${m[1]}`);
      } else if (!project.files.has(path)) {
        visit(path, readFileSync(path, "utf8"));
      }
    }
  };
  visit(rootFile, rootSource);

  const all = [...project.files.values()].join("\n");
  const names = (pattern) => [...all.matchAll(pattern)].flatMap((m) => m[1].split(",").map((s) => s.trim())).filter(Boolean);
  project.labels = new Set([...names(/\\label\{([^}]+)\}/g), ...names(/[[,]\s*label\s*=\s*\{?([^,\]}]+)/g)]);
  project.refs = new Set([...names(/\\[A-Za-z]*ref\*?\{([^}]*)\}/g), ...names(/\\hyperref\[([^\]]+)\]/g)]);
  project.cites = new Set(citations(all).flatMap((c) => c.keys).concat(names(/\\nocite\{([^}]+)\}/g)));
  project.bibitems = new Set(names(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g));

  const embedded = new Map();
  for (const env of environments(all, /^filecontents\*?$/)) {
    const { args, next } = readArgs(all, env.bodyStart);
    const name = args.find((a) => a.kind === "{");
    if (name) embedded.set(all.slice(name.start, name.end), all.slice(next, env.bodyEnd));
  }
  const bibNames = [...names(/\\bibliography\{([^}]+)\}/g), ...names(/\\addbibresource(?:\[[^\]]*\])?\{([^}]+)\}/g)];
  project.bib = bibNames.length > 0 ? new Map() : null;
  for (const name of bibNames) {
    const inline = embedded.get(name) ?? embedded.get(`${name}.bib`);
    const path = inline === undefined ? findFile(name, ".bib", [rootDir]) : null;
    if (inline === undefined && !path) {
      project.bib = null;
      project.notes.push(`bibファイルが見つからないため、文献の検査を省く: ${name}`);
      break;
    }
    for (const [key, entry] of parseBib(inline ?? readFileSync(path, "utf8"))) project.bib.set(key, { ...entry, source: name });
  }
  return project;
}

/**
 * 検査する原稿ごとに、突き合わせに使う全体（本体と、そこから読み込むファイル）を決める。
 * 章だけのファイルは、一緒に渡した本体が読み込んでいれば、その全体を使う。本体がなければ、参照と引用の突き合わせをしない。
 */
export function loadProjects(docs) {
  const own = new Map(docs.map((doc) => [doc, loadProject(doc.file, doc.source)]));
  const roots = [...own.values()].filter((p) => p.files.size > 1);
  const isRoot = (doc) => /\\begin\{document\}/.test(maskComments(doc.source));
  return new Map(docs.map((doc) => [doc, isRoot(doc) ? own.get(doc) : (roots.find((p) => p.files.has(doc.file) && p !== own.get(doc)) ?? own.get(doc))]));
}

/** 引用のコマンドを { index, length, keys } の並びで返す。 */
function citations(src) {
  const out = [];
  for (const m of src.matchAll(/\\([A-Za-z]+)\*?(?:\[[^\]]*\])*\{([^}]*)\}/g)) {
    if (CITE.test(m[1])) out.push({ index: m.index, length: m[0].length, keys: m[2].split(",").map((k) => k.trim()).filter(Boolean) });
  }
  return out;
}

/** 表の列の指定（「l|rr」「*{3}{c}」）を、列の並び（["l", "r", "r"]）と縦線の有無にする。 */
function parseColumns(spec) {
  const columns = [];
  let vertical = false;
  let i = 0;
  while (i < spec.length) {
    const ch = spec[i];
    if (ch === "|") vertical = true;
    if (ch === "*") {
      const { args, next } = readArgs(spec, i + 1);
      const inner = args[1] ? parseColumns(spec.slice(args[1].start, args[1].end)) : { columns: [], vertical: false };
      const count = Math.min(Number(args[0] ? spec.slice(args[0].start, args[0].end) : 0) || 0, 100);
      for (let n = 0; n < count; n += 1) columns.push(...inner.columns);
      vertical ||= inner.vertical;
      i = Math.max(next, i + 1);
    } else if (/[A-Za-z]/.test(ch)) {
      columns.push(ch);
      i = readArgs(spec, i + 1).next;
    } else if (/[@!<>]/.test(ch)) {
      i = Math.max(readArgs(spec, i + 1).next, i + 1);
    } else {
      i += 1;
    }
  }
  return { columns, vertical };
}

/** 表のセルから、飾りのコマンドを除く。 */
function cellText(cell) {
  return cell
    .replace(/\\pm\b/g, "±")
    .replace(/\\(?:hline|toprule|midrule|bottomrule)\b(?:\[[^\]]*\])?|\\(?:cline|cmidrule)(?:\([^)]*\))?\{[^}]*\}|\\addlinespace(?:\[[^\]]*\])?/g, "")
    .replace(/\\%/g, "%")
    .replace(/\\[,;! ]/g, "")
    .replace(/\\[A-Za-z]+/g, "")
    .replace(/[{}$~]/g, "")
    .trim();
}

/** 表を1つ検査する。 */
function checkTable(src, env, add) {
  const { args, next } = readArgs(src, env.bodyStart);
  const groups = args.filter((a) => a.kind === "{");
  // tabular*、tabularx、tabulary は、初めの引数が幅である
  const specArg = groups[/^(?:tabular\*|tabularx\*?|tabulary)$/.test(env.name) ? 1 : 0];
  if (!specArg) return;
  const { columns, vertical } = parseColumns(src.slice(specArg.start, specArg.end));
  if (vertical) add("PCK-011", specArg.start, specArg.end - specArg.start, "表の列の指定に、縦線「|」がある");

  // 列の指定の直後に「{」で始まるセルがあると、引数と区別できない。列の指定までで切る
  const bodyStart = Math.min(next, specArg.end + 1);
  const body = src.slice(bodyStart, env.bodyEnd);
  // 入れ子の表は、行と列に分けられない
  if (/\\begin\{/.test(body)) return;
  const rows = body
    .split(/\\\\(?:\s*\[[^\]]*\])?|\\tabularnewline\b/)
    .filter((row) => !/\\multicolumn\b/.test(row))
    .map((row) => row.split(/(?<!\\)&/).map(cellText))
    .filter((row) => row.some((cell) => cell !== ""));
  const [header, ...data] = rows;
  columns.forEach((type, index) => {
    const decimals = [];
    for (const row of data) {
      const value = decimalsOf(row[index] ?? "");
      if (value === null) return;
      if (value !== undefined) decimals.push(value);
    }
    if (decimals.length < 2) return;
    const name = `${index + 1}列目${header[index] ? `「${header[index]}」` : ""}`;
    // S（siunitx）とD（dcolumn）は、小数点の位置でそろえる
    if (/^[lcX]$/.test(type)) add("PCK-005", specArg.start, specArg.end - specArg.start, `${name}は数値の列のため、列の指定を「r」にして右寄せにする`);
    const kinds = [...new Set(decimals)].sort((a, b) => a - b);
    if (kinds.length > 1) add("PCK-006", specArg.start, specArg.end - specArg.start, `${name}の小数点以下の桁数が、${kinds.join("桁と")}桁で混ざっている`);
  });
}

/** 図か表の環境を1つ検査する。 */
function checkFloat(src, env, project, add) {
  const kind = env.name.includes("figure") ? "図" : "表";
  const body = src.slice(env.bodyStart, env.bodyEnd);
  const head = env.bodyStart - env.start;
  const caption = body.match(/\\caption(?:of\{[^}]*\})?\*?\s*[[{]/);
  if (!caption) add("PCK-001", env.start, head, `${kind}に\\captionがない`);
  const graphic = body.search(/\\includegraphics\b|\\begin\{tikzpicture\}/);
  if (caption && kind === "図" && graphic > caption.index) add("PCK-001", env.bodyStart + caption.index, 8, "図のキャプションは、図の下に置く");

  const labels = [...body.matchAll(/\\label\{([^}]+)\}/g)];
  if (caption && labels.length === 0) add("PCK-002", env.start, head, `${kind}に\\labelがなく、本文から参照できない`);
  else if (project.complete && labels.length > 0 && !labels.some((m) => project.refs.has(m[1].trim()))) {
    add("PCK-002", env.bodyStart + labels[0].index, labels[0][0].length, `${kind}「${labels[0][1]}」を本文で参照していない`);
  }

  // 本文を回り込ませる図は、位置と寄せ方が決まっている
  if (env.name.startsWith("wrap")) return;
  if (!/\\centering\b|\\centerline\b|\\begin\{center\}/.test(body)) add("PCK-012", env.start, head, `${kind}に\\centeringがない`);
  const option = body.match(/^\[([^\]]*)\]/);
  if (option && !/[tp]/.test(option[1])) add("PCK-013", env.bodyStart, option[0].length, `${kind}の配置の指定「${option[0]}」に、ページの上部を示す「t」がない`);
}

/**
 * LaTeXの原稿を1つ検査し、{ rule_id, line, column, excerpt, message } の並びを返す。
 * ほかのファイルとの突き合わせ（参照先のないラベル、一覧にない文献など）は、原稿の全体がそろっているときだけ行う。
 */
export function checkLatex(source, project) {
  const position = positioner(source);
  // 見本として書いたコードの中は見ない。位置を変えないため、同じ長さの空白にする
  let src = maskComments(source);
  for (const env of environments(src, /^(?:verbatim|Verbatim|lstlisting|minted|comment|filecontents)\*?$/)) {
    src = src.slice(0, env.bodyStart) + src.slice(env.bodyStart, env.bodyEnd).replace(/[^\n]/g, " ") + src.slice(env.bodyEnd);
  }
  const found = [];
  const add = (ruleId, index, length, message) => {
    found.push({ rule_id: ruleId, ...position(index), excerpt: source.slice(index, index + Math.min(length, 60)), message });
  };

  for (const env of environments(src, /^(?:wrap)?(?:figure|table)\*?$/)) checkFloat(src, env, project, add);
  for (const env of environments(src, TABLE_ENVS)) checkTable(src, env, add);

  if (project.complete) {
    for (const m of src.matchAll(/\\[A-Za-z]*ref\*?\{([^}]*)\}/g)) {
      const missing = m[1].split(",").map((s) => s.trim()).filter((s) => s && !project.labels.has(s));
      // 引数がマクロ（「#1」）のものは、定義の中である
      if (missing.length > 0 && !m[1].includes("#")) add("PCK-002", m.index, m[0].length, `参照先のラベル「${missing.join("」「")}」がない`);
    }
  }

  const reported = new Set();
  const canMatchCites = project.bib !== null || (project.complete && project.bibitems.size > 0);
  for (const cite of canMatchCites ? citations(src) : []) {
    for (const key of cite.keys) {
      if (key.includes("#") || reported.has(key)) continue;
      reported.add(key);
      const entry = project.bib?.get(key);
      if (!entry && !project.bibitems.has(key)) add("PCK-008", cite.index, cite.length, `引用した「${key}」が、参考文献にない`);
      const missing = entry ? missingInBib(entry) : [];
      if (missing.length > 0) add("PCK-009", cite.index, cite.length, `${entry.source}の「${key}」に、${missing.join("と")}がない`);
    }
  }

  for (const env of environments(src, /^thebibliography$/)) {
    const items = [...src.slice(env.bodyStart, env.bodyEnd).matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g)];
    items.forEach((m, i) => {
      const index = env.bodyStart + m.index;
      const text = src.slice(index + m[0].length, items[i + 1] ? env.bodyStart + items[i + 1].index : env.bodyEnd);
      const key = m[1].trim();
      if (project.complete && !project.cites.has(key) && !project.cites.has("*")) add("PCK-008", index, m[0].length, `参考文献の「${key}」を、本文で引用していない`);
      const missing = missingInReference(text);
      if (missing.length > 0) add("PCK-009", index, m[0].length, `参考文献の「${key}」に、${missing.join("と")}がない`);
    });
  }

  const headings = [...src.matchAll(/\\(chapter|section|subsection)\*?(?:\[[^\]]*\])?\{([^}]*)\}/g)];
  headings.forEach((m, i) => {
    if (!METHOD_HEADING.test(m[2].trim())) return;
    const next = headings.slice(i + 1).find((h) => HEADINGS[h[1]] < HEADINGS[m[1]] || h[1] === m[1]);
    const body = src.slice(m.index + m[0].length, next?.index ?? src.length);
    // 章の中身を別のファイルから読み込むときは、図の有無が分からない
    if (/\\(?:includegraphics|input|include|subfile)\b|\\begin\{(?:figure|tikzpicture)/.test(body)) return;
    add("PCK-010", m.index, m[0].length, "提案手法の章に図がない。手法の概要図を入れる");
  });

  return found;
}
