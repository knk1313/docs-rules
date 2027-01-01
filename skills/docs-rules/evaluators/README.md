# evaluators/

`rules/`のルールを機械で検査するための入口と設定を置く。

| 置くもの | 内容 |
| --- | --- |
| [score.mjs](score.mjs) | 検査の入口。文書を渡すと、違反の一覧をJSONで返す |
| [diff.mjs](diff.mjs) | 意味の差分の検査。直す前と後の文書を渡すと、数値や否定などの変わった語をJSONで返す |
| [lookup.mjs](lookup.mjs) | ルールと指針の節の抜き出し。IDか`score.mjs`の出力を渡すと、`rules/`と`guides/`から該当する節だけを出す |
| [package.json](package.json)、[package-lock.json](package-lock.json) | 検査で使うパッケージと版。`score.mjs`はロックファイルの版のとおりにパッケージを入れる |
| [textlintrc.json](textlintrc.json) | textlintの設定 |
| [prh/manual.yml](prh/manual.yml) | textlint-rule-prhの辞書（FW-002の「〜を行う」「〜を実施する」、FW-004の重言、NOT-042の仮名で書く語、NOT-043の誤字、NOT-046の送り仮名） |
| [custom-rules/](custom-rules/) | 自前のtextlintルール |
| [lib/rule-helpers.js](lib/rule-helpers.js) | 自前のtextlintルールが共通で使う部品 |
| [lib/paper-helpers.js](lib/paper-helpers.js) | 論文だけのルールが共通で使う部品（図表とキャプションの組、参考文献の一覧など） |
| [lib/latex.mjs](lib/latex.mjs) | LaTeXの原稿から本文を取り出す処理と、図表、参照、引用、文献の検査 |
| [docs-rules.markdownlint-cli2.jsonc](docs-rules.markdownlint-cli2.jsonc) | markdownlintの設定 |

設定ファイルの名前は「.」で始めない。スキルをzipでアップロードする経路などで「.」で始まるファイルが落ちるため。`score.mjs`は`--config`で設定ファイルのパスを渡す。

## 使い方

```bash
node skills/docs-rules/evaluators/score.mjs [--body] [--paper] <文書のパス>...
node skills/docs-rules/evaluators/diff.mjs <直す前の文書> <直した後の文書>
node skills/docs-rules/evaluators/lookup.mjs <ID>...
node skills/docs-rules/evaluators/lookup.mjs --violations <score.mjsの出力のJSONのパス>
```

`diff.mjs`の使い方と出力は、ファイルの先頭のコメントと[references/meaning-diff.md](../references/meaning-diff.md)を参照。`lookup.mjs`は、「### <ID>」で始まる見出しから、次の見出しの手前までを出す。見つからないIDがあると、終了コード1を返す。

- 前提：Node.js 22.12以上とnpm。検査で使うtextlintが22.12以上を、markdownlint-cli2が22以上を求める。`score.mjs`は標準モジュールだけで書いてあり、利用者に事前の`npm install`を求めない
- 文書を二つ以上渡すと、ツールの起動を1回にまとめて検査し、文書ごとの結果を配列で返す
- `--body`を付けると、IssueやPRの本文として検査する。題名は別の欄にあるため、文書が見出し1で始まらなくても指摘しない（MKD-002のMD041）。渡したすべての文書に効く
- `--paper`を付けると、論文として検査する。ほかのルールに、論文だけのルール（[rules/paper.md](../rules/paper.md)）を足す。参考文献の節では表記と文体の指摘（`NOT-`、`GRM-`、`FW-`）を外し、図表のキャプションには句点を求めない。渡したすべての文書に効く
- 拡張子が`.tex`の文書は、LaTeXの原稿として検査する。扱いは「[LaTeX](#latex)」に書く
- 拡張子が`.txt`（大文字も同じ）の文書は、Markdown記法のルール（`MKD-`）を検査しない
- ほかの文書は、拡張子に関わらずMarkdownとして検査する。文書のあるリポジトリのmarkdownlintの設定（`.markdownlint.json`など）は使わない

### パッケージの入れ方

textlintとmarkdownlint-cli2は、初回の実行で`score.mjs`が自分で入れる。

- 版：[package-lock.json](package-lock.json)のとおりに`npm ci`で入れる。インストール時のスクリプトは動かさない（`--ignore-scripts`）
- 入れる場所：利用者のキャッシュ。環境変数`DOCS_RULES_CACHE_DIR`で変えられる
  - macOS：`~/Library/Caches/docs-rules`
  - Linux：`~/.cache/docs-rules`。`XDG_CACHE_HOME`があればその下
  - Windows：`%LOCALAPPDATA%\docs-rules`
- 場所の名前にロックファイルのハッシュを含め、ロックファイルが変わると別の場所に入れる。7日より長く使っていない前の版の場所は消す
- 初回の実行は、パッケージの取得に数秒から20秒ほどかかる

### 終了コード

| 終了コード | 意味 |
| --- | --- |
| 0 | 違反なし |
| 1 | 違反あり（文書が二つ以上なら、どれかに違反がある） |
| 2 | 引数の誤り（文書がない、文書のパスがファイルでない、文書を読めない、知らないオプション） |
| 3 | textlintかmarkdownlint-cli2を実行できなかった（Node.jsが`package.json`の`engines`の版より古い、ネットワークがなくパッケージを入れられない、npmがないなど） |

### 出力の形式

```json
{
  "file": "notes.md",
  "checked_rules": ["FW-001", "NOT-022"],
  "skipped_rules": [],
  "violations": [
    {
      "rule_id": "NOT-022",
      "line": 3,
      "column": 7,
      "excerpt": " ",
      "fix": "「 」→「」",
      "message": "原則として、全角文字と半角文字の間にスペースを入れません。",
      "judge": "機械",
      "checker": "textlint：ja-space-between-half-and-full-width",
      "severity": "推奨",
      "confidence": "高"
    }
  ]
}
```

| 項目 | 意味 |
| --- | --- |
| `file` | 検査した文書のパス。引数に渡したとおりの文字列 |
| `checked_rules` | 検査したルールID。ここにあって`violations`に出ないルールは合格である |
| `skipped_rules` | 「判定」欄に判定手段が書いていないため検査しなかったルール |
| `violations[].rule_id` | ルールID。対応するルールがない判定手段の指摘は`null` |
| `violations[].line`、`column` | 該当箇所の行と桁（1始まり） |
| `violations[].excerpt` | 該当箇所の文字列 |
| `violations[].fix` | 直し方。ツールが修正候補を返したときは`「A」→「B」`の形、返さないときはルールの見出しの要約 |
| `violations[].message` | 判定手段のメッセージ。「〜」と「～」の混在（NOT-045）は、形ごとの数と多い方の割合をここに書く |
| `violations[].judge` | 判定の方法。機械で判定したルールだけを検査するため、常に「機械」 |
| `violations[].checker` | 判定手段（`textlint：<ルール名>`、`markdownlint：MD0xx`、`latex：pck-0xx`） |
| `violations[].severity` | ルールの重要度（「誤り」か「推奨」）。対応するルールがない指摘は`null` |
| `violations[].confidence` | ルールの確度（「高」か「中」）。「中」は、文脈によっては違反でない箇所も指摘する。対応するルールがない指摘は`null` |

- 判定手段とルールIDの対応は、実行のたびに`rules/*.md`の「判定」欄から作る。重要度と確度も、各ルールの「重要度」「確度」欄から読む。ルールを足すときに`score.mjs`を直す必要はない
- ja-no-redundant-expressionはFW-001とFW-002の両方に当たるため、「〜を行う」の指摘は`FW-002`、それ以外は`FW-001`で返す
- 複数の判定手段が、同じルールIDで同じ箇所を指摘したときは1件にまとめる
- no-doubled-joshiの指摘のうち、前の同じ助詞との間に述語があるもの（「表示が崩れる不具合が見つかった」）は外す
- MD034の指摘のうち、かぎ括弧の中と例示用のドメイン（`example.com`など）のメールアドレスは外す
- `jtf-style/2.1.2.漢字`の指摘のうち、常用漢字表の本表の字体（「𠮟」「塡」「剝」「頰」）と、伏せ字の「〇」は外す

## textlint

3プリセットを使い、`rules/`に残したルールに対応する項目だけを有効にする。3プリセットは、preset-ja-technical-writing、preset-jtf-style、preset-ja-spacingである。どの項目がどのルールに当たるかは、各ルールの「判定」欄に書く。ルールを足すときは、`textlintrc.json`で対応する項目を有効にし、「判定」欄に書く。

自前のルールは`custom-rules/`に置き、textlintの`--rulesdir`で読み込む。ルール名はファイル名に`docs-rules/`を付けたものになる。

- ファイル名は、ルールIDを小文字にしたもの（`grm-001.js`）にする。1ファイルで1ルールを判定する
- textlintは`custom-rules/`の`.js`をすべてルールとして読み込む。ルールでないファイルは置かない
- 共通の部品は[lib/rule-helpers.js](lib/rule-helpers.js)に置く。本文の文字列を正規表現で探すだけのルールは、`patternRule`で書く

| ルール | docs-rules | 判定すること |
| --- | --- | --- |
| [docs-rules/fw-003](custom-rules/fw-003.js) | FW-003 | 定型の前置きと結び（「いかがでしたでしょうか」「結論から言うと」など）の語の一覧 |
| [docs-rules/grm-001](custom-rules/grm-001.js) | GRM-001 | 本文の文末を常体と敬体に分けて数え、少ない方の文末。見出し、箇条書、表、引用の中は見ない |
| [docs-rules/grm-005](custom-rules/grm-005.js) | GRM-005 | no-doubled-joshiが見ない「の」の連続。漢字、片仮名、英数字の語を「の」で3つ以上つないだ並び |
| [docs-rules/grm-006](custom-rules/grm-006.js) | GRM-006 | no-double-negative-jaが拾わない「〜ないとは言えない」「〜ないとも限らない」 |
| [docs-rules/grm-020](custom-rules/grm-020.js) | GRM-020 | 「お（ご）〜になられる」「おっしゃられる」などの二重敬語。「れる」を外した形を候補として返す |
| [docs-rules/grm-021](custom-rules/grm-021.js) | GRM-021 | 「（さ）せていただく」とその活用形 |
| [docs-rules/mkd-009](custom-rules/mkd-009.js) | MKD-009 | 語の途中に書いた「`__語__`」 |
| [docs-rules/mkd-010](custom-rules/mkd-010.js) | MKD-010 | リンクの文言の「こちら」「ここ」「リンク」など |
| [docs-rules/mkd-011](custom-rules/mkd-011.js) | MKD-011 | 空白だけの代替テキスト |
| [docs-rules/mkd-015](custom-rules/mkd-015.js) | MKD-015 | 太字のラベルとコロンで始まる段落。箇条書の項目は見ない |
| [docs-rules/not-002](custom-rules/not-002.js) | NOT-002 | 全角の「．」「，」。数字に挟まれたものは小数点と桁区切りとみなし、半角に直す候補を返す |
| [docs-rules/not-003](custom-rules/not-003.js) | NOT-003 | 和文の直後の半角の「!」「?」と、「‼」「⁉」「⁈」「⁇」。全角に直す候補を返す |
| [docs-rules/not-023](custom-rules/not-023.js) | NOT-023 | 全角スペースと、読点や句点の直後の半角スペース |
| [docs-rules/not-038](custom-rules/not-038.js) | NOT-038 | 本文の「—」「―」「─」「━」 |
| [docs-rules/not-039](custom-rules/not-039.js) | NOT-039 | 見出しの外の絵文字。「©」「®」「™」「ℹ」「‼」「⁉」と矢印は除く |
| [docs-rules/not-041](custom-rules/not-041.js) | NOT-041 | 同じ片仮名の語の、語末の「ー」のある形とない形。ない形に「ー」を足す候補を返す |
| [docs-rules/not-044](custom-rules/not-044.js) | NOT-044 | 和文の中の半角の丸括弧、コロン、セミコロン。全角に直す候補を返す。1字の括弧（「(イ)」）と引用とURLの中は見ない |
| [docs-rules/not-045](custom-rules/not-045.js) | NOT-045 | 範囲を示す半角の「~」と、「〜」と「～」のうち少ない方 |
| [docs-rules/str-001](custom-rules/str-001.js) | STR-001 | 「〜について」「〜に関して」で終わる見出し |
| [docs-rules/str-002](custom-rules/str-002.js) | STR-002 | 「次のN点」の数と、直後の箇条書にある項目の数の食い違い |
| [docs-rules/str-003](custom-rules/str-003.js) | STR-003 | 年の入った日付と、括弧で添えた曜日の食い違い。正しい曜日を候補として返す |
| [docs-rules/pck-001](custom-rules/pck-001.js) | PCK-001 | 図表のキャプションの有無と、図のキャプションの位置 |
| [docs-rules/pck-002](custom-rules/pck-002.js) | PCK-002 | 本文で参照していない図表と、参照先のない図表番号 |
| [docs-rules/pck-003](custom-rules/pck-003.js) | PCK-003 | 図表番号の重複、飛び、逆順 |
| [docs-rules/pck-004](custom-rules/pck-004.js) | PCK-004 | 引用の外の、カンマのない4桁以上の数値。カンマを入れた形を候補として返す |
| [docs-rules/pck-005](custom-rules/pck-005.js) | PCK-005 | 右寄せでない数値の列 |
| [docs-rules/pck-006](custom-rules/pck-006.js) | PCK-006 | 小数点以下の桁数が混ざった列 |
| [docs-rules/pck-007](custom-rules/pck-007.js) | PCK-007 | 「〜が問題である」とその活用形 |
| [docs-rules/pck-008](custom-rules/pck-008.js) | PCK-008 | 引用番号と参考文献の一覧の食い違い |
| [docs-rules/pck-009](custom-rules/pck-009.js) | PCK-009 | 出版年かページのない参考文献 |
| [docs-rules/pck-010](custom-rules/pck-010.js) | PCK-010 | 図のない「提案手法」の章 |

## LaTeX

LaTeXの原稿は、`--paper`がなくても論文として検査する。Markdown記法のルール（`MKD-`）と、図表の番号のルール（PCK-003）は使わない。

- 本文は、コマンドを除いて取り出し、textlintで検査する。数式、引用、参照は「`` `…` ``」に置き換え、行と桁は元の原稿の位置に直す。脚注は別の段落に分ける
- 図表、参照、引用、文献は、LaTeXのソースとbibファイルから直接検査する
- 参照と引用は、`\input`と`\include`で読み込むファイルも含めて突き合わせる。指摘を出すのは、渡したファイルだけである。章のファイルだけを渡したときは、ほかの章にあるかもしれないため、参照を突き合わせない
- LaTeXは実行せず、マクロも展開しない。図表や引用を自前のマクロで書いた箇所は見分けられない

## markdownlint

Markdown記法のルール（[rules/markup.md](../rules/markup.md)）は、markdownlint-cli2で判定する。既定で有効な全ルールを土台にし、MD013（行の長さ）だけを無効にする。各MD番号とルールの対応は、`rules/markup.md`の「判定」欄と設定ファイルのコメントに書く。
