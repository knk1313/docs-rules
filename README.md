# docs-rules

[![CI](https://github.com/knk1313/docs-rules/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/knk1313/docs-rules/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/knk1313/docs-rules)](https://github.com/knk1313/docs-rules/releases)
[![Stars](https://img.shields.io/github/stars/knk1313/docs-rules)](https://github.com/knk1313/docs-rules/stargazers)

日本語の文書を、表記・文体・Markdown記法のルールに沿って書き、機械の検査で確かめるためのClaude Codeスキルです。

## 何をするか

スキルを入れると、Claude Codeは日本語の文書を書き終えた後に`evaluators/score.mjs`で検査して、違反を直します。ルールはすべて、textlintとmarkdownlintで機械的に検査できるものだけに絞っています。

ルール集は、書く前に通して読ませません。書く前は`SKILL.md`にある短い要点だけを守り、検査で違反したルールの節だけを`evaluators/lookup.mjs`で読ませます。ルールと指針を全部読むと、1回の利用で3万字ほどを読み込むためです。

機械では見分けにくい書き方は、`guides/`に指針として置きます。主な指針は`SKILL.md`の要点に入れ、詳しくはIDで引きます。次の3種類があります。

- `guides/writing.md`：結論を先に書く、一文に論点を一つにする、生成された文章に出やすい型を避ける、などの書き方の指針
- `guides/doc-types.md`：README、手順書、報告、議事録、IssueとPRなど、文書の役割ごとに置く要素と順番
- `guides/paper.md`：論文だけの指針

検査のほかに、次の確認も行います。

- 既にある文書を直したときは、`evaluators/diff.mjs`で直す前と後を比べ、数値、否定、確度を表す語が変わっていないかを確かめる
- 他の人が読む文書を書いたときは、書いた経緯を知らないサブエージェントに読ませ、説明の足りない用語や指すものが決まらない語を探す
- 「〜」と「～」が混ざっていて、多い方が7割に満たないときは、どちらにそろえるかを利用者に確かめる

| ファイル | 主なルール |
| --- | --- |
| `rules/notation.md` | 全角と半角の間、全角どうし、括弧の前後にスペースを入れない。「。」「、」を使う。和文の中の「！」「？」、括弧、コロン、範囲の「〜」は全角で書く。半角カナ、全角英数字、全角のダッシュ、絵文字を使わない。漢字を7字以上続けない。外来語の語末の長音をそろえる。補助動詞と形式名詞は仮名で書く。送り仮名は本則で送る。常用漢字表にない漢字を使わない。括弧を閉じ忘れない。誤字を直す。「〜」と「～」をそろえる |
| `rules/grammar.md` | 常体と敬体を混ぜない。見出しに句点を付けない。「が」で文をつながない。同じ助詞や「の」を続けない。二重否定、ら抜き言葉、二重敬語、「させていただく」を使わない。一文は100字以内、読点は3つまで |
| `rules/forbidden-words.md` | 「〜することができる」は「〜できる」、「〜を行う」「〜を実施する」は「〜する」と書く。「まず最初に」のような重言を使わない。「いかがでしたでしょうか」のような定型の前置きと結びを使わない |
| `rules/markup.md` | 見出しの階層、箇条書の記号、コードブロックの言語名、リンクの文言、表の形などのMarkdown記法。段落を太字のラベルとコロンで始めない |
| `rules/structure.md` | 見出しを「〜について」で終えない。「次の3点」のように挙げた数と箇条書の項目の数を合わせる。日付と曜日を合わせる |
| `rules/paper.md` | 論文だけのルール。図表にキャプションを付けて本文で参照する。4桁以上の数値をカンマで区切る。引用と参考文献を対応させる。`score.mjs`に`--paper`を付けたときと、LaTeXの原稿だけで検査する |

検査で誤検出や直せない違反に気付いたときは、改善点の候補として手元のファイルにためます。たまった候補は、`docs-rules-feedback`スキルでIssueにできます。

## インストール

Claude Codeでは3通りあります。claude.aiで使う場合は、4のとおりzipをアップロードします。

### 1. 手動配置

クローンして、スキルディレクトリに置きます。

```bash
git clone https://github.com/knk1313/docs-rules.git
mkdir -p ~/.claude/skills
cp -r docs-rules/skills/docs-rules ~/.claude/skills/docs-rules
cp -r docs-rules/skills/docs-rules-feedback ~/.claude/skills/docs-rules-feedback
```

`docs-rules-feedback`は、改善点をIssueにするためのスキルです。使わない場合は、2行目のコピーを省けます。

Claude Codeは、再起動時にこのスキルを読み込みます。

### 2. `npx skills add`

GitHubから直接入れます。

```bash
npx skills add knk1313/docs-rules
```

### 3. Claude Codeプラグイン

Claude Codeのセッション内で実行します。

```text
/plugin marketplace add knk1313/docs-rules
/plugin install docs-rules@docs-rules
```

### 4. claude.aiへのアップロード

[Releases](https://github.com/knk1313/docs-rules/releases)から`docs-rules-vX.Y.Z.zip`を取得し、claude.aiのスキルの設定でアップロードします。zipは、版を上げた変更が`main`に入ったときにGitHub Actionsが作ります。zipには`docs-rules-feedback`を入れていません。

## 使い方

インストールしたうえで、Claude Codeのセッションで日本語の文書を頼みます。

```text
今日の作業をMarkdownにまとめて
```

既存の文書を直すこともできます。プラグインとして入れた場合は、スラッシュコマンドで明示的に呼べます。

```text
/docs-rules:docs-rules README.mdを校正して
```

検査だけを手で動かすこともできます。

```bash
node skills/docs-rules/evaluators/score.mjs README.md
```

論文は、Markdownの原稿なら`--paper`を付け、LaTeXの原稿ならそのまま渡します。

```bash
node skills/docs-rules/evaluators/score.mjs --paper paper.md
node skills/docs-rules/evaluators/score.mjs main.tex chapters/*.tex
```

たまった改善点の候補は、次のように頼むとIssueの下書きになります。下書きを確かめて承認したものだけが、Issueとして出ます。

```text
docs-rulesの改善点をIssueにして
```

## 動作環境

- Claude Codeで動作を確かめています。スキルの本体はMarkdownだけなので、`SKILL.md`の形式を読める他のエージェントでも読めます
- 検査（`evaluators/score.mjs`）には、Node.js 22.12以上とnpmが要ります。検査で使うtextlintが、この版を求めるためです。ない環境では検査を飛ばし、ルールを読んで目で確かめます
- 検査は、初回の実行でtextlintとmarkdownlint-cli2をnpmから取得し、利用者のキャッシュ（macOSは`~/Library/Caches/docs-rules`）に入れます。版は`package-lock.json`で依存の依存まで固定し、インストール時のスクリプトは動かしません。詳しくは[evaluators/README.md](skills/docs-rules/evaluators/README.md)を参照してください

## ディレクトリ構成

```text
docs-rules/
├── .claude-plugin/         # Claude Codeプラグインとマーケットプレイスのマニフェスト
├── .github/                # IssueとPRのテンプレート、GitHub Actionsのワークフロー、Dependabotの設定
├── ci/                     # CIのプラグインの検証で使うClaude Codeの版
├── skills/
│   ├── docs-rules/
│   │   ├── SKILL.md
│   │   ├── rules/          # 表記、文体、禁止語、Markdown記法、構成のルール（機械で検査する）
│   │   ├── guides/         # 書き方の指針と、文書の役割ごとの指針（書き手が守る）
│   │   ├── references/     # 特定の場面だけで読む手順（意味の差分、文脈のない読み手、改善点の候補）
│   │   └── evaluators/     # 検査の入口（score.mjs）、意味の差分の検査（diff.mjs）、ルールの節の抜き出し（lookup.mjs）、textlintとmarkdownlintの設定、prh辞書、自前のtextlintルール
│   └── docs-rules-feedback/
│       ├── SKILL.md        # 改善点の候補をIssueにする手順
│       └── scripts/        # 改善点の候補をためる（feedback.mjs）
├── tests/                  # ルールごとの誤例と正例（cases/）と、それを検査するrun-cases.mjs
├── AGENTS.md               # AIエージェント向けの禁止事項と規約、開発の手順
├── CLAUDE.md               # Claude Code用の入口（AGENTS.mdを読み込む）
└── README.md
```

## バージョン管理

版は`.claude-plugin/plugin.json`の`version`で管理し、[Semantic Versioning 2.0.0](https://semver.org/lang/ja/)に従います。スキルを変えるPRで一緒に上げます。`main`に入ると、GitHub Actionsが同じ版のタグとReleaseを作ります。

| 上げる桁 | 変更の内容 |
| --- | --- |
| X（メジャー） | 既存のルールIDの削除や意味の変更、検査の出力からの項目の削除、項目の型の変更、インストール方法の変更 |
| Y（マイナー） | ルールの追加など、既存の利用者がそのまま使える変更 |
| Z（パッチ） | 誤字や説明の修正、誤検出や見逃しの直し |

- `1.0.0`までは`0.Y.Z`で、マイナーの変更にもルールIDの削除や意味の変更を含めることがあります
- 変更点は[Releases](https://github.com/knk1313/docs-rules/releases)に書きます。リリースの手順は[AGENTS.md](AGENTS.md)の「リリース」を参照してください

## 利用条件

`skills/docs-rules/`の`rules/`と`guides/`の一部は、次の資料を基に編集・加工したものです。各ルールの「出典」欄に、資料名と該当箇所を書いています。

| 資料 | 資料の利用条件 | 本リポジトリでの扱い |
| --- | --- | --- |
| [公用文作成の考え方](https://www.bunka.go.jp/koho_hodo_oshirase/hodohappyo/93650001.html)（文化審議会建議、令和4年1月7日） | [文部科学省ウェブサイト利用規約](https://www.mext.go.jp/b_menu/1351168.htm)（CC BY 4.0互換） | 文化庁の資料を基に、自分の文章で書き直して編集・加工しています |
| [新しい時代に応じた国語施策について（審議経過報告）](https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kakuki/20/tosin03/09.html)（第20期国語審議会、平成7年） | [文部科学省ウェブサイト利用規約](https://www.mext.go.jp/b_menu/1351168.htm)（CC BY 4.0互換） | 文化庁の資料を基に、自分の文章で書き直して編集・加工しています。GRM-019に使います |
| [JTF日本語標準スタイルガイド](https://www.jtf.jp/tips/styleguide)第4.0版（日本翻訳連盟） | CC BY 4.0 | 自分の文章で書き直して編集・加工しています |
| [デジタル庁デザインシステム](https://design.digital.go.jp/dads/)（リンクテキストのページ） | 公共データ利用規約（PDL1.0、CC BY 4.0互換） | デジタル庁の資料を基に、自分の文章で書き直して編集・加工しています。MKD-010に使います |
| [敬語の指針](https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/keigo_tosin.pdf)（文化審議会答申、平成19年2月2日） | [文部科学省ウェブサイト利用規約](https://www.mext.go.jp/b_menu/1351168.htm)（CC BY 4.0互換） | 文化庁の資料を基に、自分の文章で書き直して編集・加工しています。GRM-020とGRM-021に使います |
| [nanaism/yomiyasu](https://github.com/nanaism/yomiyasu)、[coji/natural-japanese](https://github.com/coji/natural-japanese)、[isamu/lab](https://github.com/isamu/lab)のchaff | MIT | 考え方を参考にし、文章は写さずに書き直しています。FW-003、NOT-038、NOT-039、MKD-015、STR-001〜STR-003に使います |
| [enunun/system-development-skills](https://github.com/enunun/system-development-skills)のdocumentation-guidelines | MIT | 考え方を参考にし、文章は写さずに書き直しています。`guides/`のWRT-001、WRT-022、WRT-023に使います |
| [「AIくささ」の指摘まとめ 2026年版](https://qiita.com/piijey/items/5e60a15028b305d2f285)（piijey、Qiita） | 記事に記載なし | 考え方だけを参考にし、文章と例は自分で書いています。`guides/`のWRT-024〜WRT-027に使います |
| [AnIT012/nihongo](https://github.com/AnIT012/nihongo) | MIT | 考え方を参考にし、文章は写さずに書き直しています。`guides/`のWRT-002、WRT-024、WRT-027〜WRT-029、DOC-011に使います |

- 上の資料の作成元は、本リポジトリの作成や内容に関わっていません。本リポジトリのルールは、作成元の見解を示すものではありません
- CC BY-SA 4.0の資料（CommonMark Spec）は、考え方の参照にとどめ、文章をリポジトリに置きません
