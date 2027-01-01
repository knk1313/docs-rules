"use strict";
// custom-rules/の自前のtextlintルールが共通で使う部品。
// textlintは--rulesdirのディレクトリにある.jsをすべてルールとして読み込むため、部品はcustom-rules/の外に置く。

/** ノードとその子から、表示される文言を取り出す。 */
function textOf(node) {
  if (typeof node.value === "string") return node.value;
  return (node.children || []).map(textOf).join("");
}

/** 文字列を、正規表現の中でそのままの文字として扱える形にする。 */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 修正候補を返すルールの形にする。textlintは、修正候補を返すルールにlinterとfixerの両方を求める。 */
function fixable(reporter) {
  return { linter: reporter, fixer: reporter };
}

/**
 * 指定した種類のノード（"Header"、"List"など）の中にいるかを数える。
 * handlersをルールのハンドラーに混ぜ、inside()が真の間は、そのノードの中にいる。
 * textlintは子ノードを、親のノードと親の「:exit」の間にたどる。
 */
function trackInside(Syntax, types) {
  let depth = 0;
  const handlers = {};
  for (const type of types) {
    handlers[Syntax[type]] = () => {
      depth += 1;
    };
    handlers[`${Syntax[type]}:exit`] = () => {
      depth -= 1;
    };
  }
  return { handlers, inside: () => depth > 0 };
}

/**
 * 本文の文字列（Str）を正規表現で探し、当たった箇所をすべて指摘するルールを作る。直し方の候補は返さない。
 * - pattern：gフラグを付けた正規表現
 * - message(m)：当たった箇所の指摘の文言
 * - skip(m)：真を返した箇所は指摘しない（省略できる）
 * - outside：中を見ないノードの種類（省略できる。例：["Header"]）
 * コードブロックとインラインのコードは、textlintのStrに入らないため見ない。
 */
function patternRule({ pattern, message, skip, outside = [] }) {
  return function (context) {
    const { Syntax, RuleError, report, getSource, locator } = context;
    const tracker = trackInside(Syntax, outside);
    return {
      ...tracker.handlers,
      [Syntax.Str](node) {
        if (tracker.inside()) return;
        const text = getSource(node);
        for (const m of text.matchAll(pattern)) {
          if (skip && skip(m)) continue;
          report(node, new RuleError(message(m), { padding: locator.range([m.index, m.index + m[0].length]) }));
        }
      },
    };
  };
}

// 和文の文字（漢字、仮名、全角の記号と英数字）
const JAPANESE = /[　-ヿ㐀-鿿豈-﫿＀-￯]/u;

/** 「!」のように、記号だけをかぎ括弧で囲み、記号そのものを指しているかを見る。 */
function isQuotedSymbol(text, index, length) {
  return text[index - 1] === "「" && text[index + length] === "」";
}

// 本文の文字列に入らない部分（コード、画像、HTML、URL）の代わりに置く1字。和文の文字にも欧文の文字にも数えない
const OPAQUE = "\uFFFC";

/**
 * 文字列の中のURLの範囲 [開始, 終了] を返す。URLの中の記号は、直すとリンクが切れるため見ない。
 * 空白、全角の括弧、句読点か、URLの中で始まっていない「)」の前までをURLとみなす。
 */
function urlRanges(text) {
  return [...text.matchAll(/https?:\/\/[^\s<>（）「」『』、。]+/g)].map((m) => {
    let depth = 0;
    let length = 0;
    for (const ch of m[0]) {
      if (ch === "(") depth += 1;
      else if (ch === ")") depth -= 1;
      if (depth < 0) break;
      length += ch.length;
    }
    return [m.index, m.index + length];
  });
}

/**
 * 段落、見出し、表のセルの本文を、強調やリンクの記号を除いた1本の文字列にする。
 * 「**目的**: 説明」の「:」の前の字や、「設定(既定は`a`)」の対の括弧を、太字やコードをまたいで見分けるため。
 * positions は、文字列の各文字の、ノードの先頭から数えた位置。
 */
function blockText(block, Syntax, getSource) {
  let text = "";
  const positions = [];
  const add = (chars, start) => {
    for (let i = 0; i < chars.length; i += 1) positions.push(start + i);
    text += chars;
  };
  (function walk(node) {
    for (const child of node.children) {
      const start = child.range[0] - block.range[0];
      if (child.type === Syntax.Str) {
        let source = getSource(child);
        for (const [from, to] of urlRanges(source)) source = source.slice(0, from) + OPAQUE.repeat(to - from) + source.slice(to);
        add(source, start);
      } else if (child.type === Syntax.Delete && !getSource(child).startsWith("~~")) {
        // 同じ段落の二つの半角の「~」は、間を取り消し線として読まれる。本文の「~」として戻す
        add("~", start);
        walk(child);
        add("~", child.range[1] - block.range[0] - 1);
      } else if (child.children) {
        walk(child);
      } else {
        add(OPAQUE, start);
      }
    }
  })(block);
  return { text, positions };
}

/**
 * 本文の中で、書き方の決まった記号を探し、直し方の候補を付けて指摘するルールを作る。
 * - find(text, source)：直す箇所の配列 [{ index, length, to }] を返す。text は段落、見出し、表のセルの本文（blockText）、
 *   source は文書の全体。to は直した後の文字列
 * - outside：中を見ないノードの種類（省略できる。例：["BlockQuote"]）
 */
function replaceRule({ find, outside = [] }) {
  return fixable(function (context) {
    const { Syntax, RuleError, report, getSource, fixer, locator } = context;
    const tracker = trackInside(Syntax, outside);
    let source = "";
    function check(node) {
      if (tracker.inside()) return;
      const { text, positions } = blockText(node, Syntax, getSource);
      for (const { index, length, to } of find(text, source)) {
        const range = [positions[index], positions[index + length - 1] + 1];
        // 「**本当!**?」のように太字の終わりなどをまたぐと、置き換えで太字の記号が消えるため、指摘しない
        if (range[1] - range[0] !== length) continue;
        report(
          node,
          new RuleError(`「${text.slice(index, index + length)}」は、全角の「${to}」で書く`, {
            padding: locator.range(range),
            fix: fixer.replaceTextRange(range, to),
          })
        );
      }
    }
    return {
      ...tracker.handlers,
      [Syntax.Document](node) {
        source = getSource(node);
      },
      [Syntax.Paragraph]: check,
      [Syntax.Header]: check,
      [Syntax.TableCell]: check,
    };
  });
}

// 多い方の形が、出てきた数のこの割合に満たないときは、どちらにそろえるかを決めつけない
const MAJORITY_SHARE = 0.7;

/**
 * 文書の中で、同じものを表す複数の形（「〜」と「～」など）が混ざっていないかを見るルールを作る。
 * 文書を読み終えた後に形ごとの数を比べ、少ない方の形の箇所を指摘する。
 * - 多い方が7割以上のときは、多い方に直す候補を返す
 * - 7割に満たないときは候補を返さず、どちらにそろえるかを利用者に確かめるよう、メッセージに書く
 * - 数が同じときは、文書で先に出てきた形を多い方とみなす
 *
 * groups は { name, collect(text) } の配列。collect は Str の文字列を受け取り、[{ index, form }] を返す。
 * form は、そろえる形の文字列そのもの（置き換えにそのまま使う）。
 * outside は、指摘も数えることもしないノードの種類（省略できる。例：["BlockQuote"]）。
 */
function consistencyRule(groups, { outside = [] } = {}) {
  return fixable(function (context) {
    const { Syntax, RuleError, report, getSource, fixer, locator } = context;
    const tracker = trackInside(Syntax, outside);
    // グループごとの出現箇所（{ node, index, form }）
    const found = groups.map(() => []);
    return {
      ...tracker.handlers,
      [Syntax.Str](node) {
        if (tracker.inside()) return;
        const text = getSource(node);
        groups.forEach((group, g) => {
          for (const { index, form } of group.collect(text)) found[g].push({ node, index, form });
        });
      },
      [`${Syntax.Document}:exit`]() {
        groups.forEach((group, g) => {
          const places = found[g];
          const counts = new Map();
          for (const p of places) counts.set(p.form, (counts.get(p.form) ?? 0) + 1);
          if (counts.size < 2) return;
          // Map は最初に入れた順を保つため、同じ数なら先に出てきた形が残る
          let major = null;
          for (const [form, n] of counts) if (major === null || n > counts.get(major)) major = form;
          const total = places.length;
          const share = counts.get(major) / total;
          const summary = `${group.name}で「${[...counts.keys()].join("」と「")}」が混ざっている。多い方は「${major}」（${total}件中${counts.get(major)}件、${Math.round(share * 100)}%）`;
          for (const p of places) {
            if (p.form === major) continue;
            const range = [p.index, p.index + p.form.length];
            if (share >= MAJORITY_SHARE) {
              report(p.node, new RuleError(summary, { padding: locator.range(range), fix: fixer.replaceTextRange(range, major) }));
            } else {
              report(p.node, new RuleError(`${summary}。多い方が7割に満たないため、どちらにそろえるかを利用者に確かめる`, { padding: locator.range(range) }));
            }
          }
        });
      },
    };
  });
}

module.exports = { textOf, escapeRegExp, fixable, trackInside, patternRule, replaceRule, consistencyRule, isQuotedSymbol, JAPANESE, OPAQUE, MAJORITY_SHARE };
