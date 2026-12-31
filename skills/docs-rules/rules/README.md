# rules/

日本語の文書に共通する表記・文体・Markdown記法のルールを置く。ここに置くのは、`evaluators/score.mjs`で機械的に検査できるルールだけである。

## ファイルの分け方

| ファイル | 内容 | IDのprefix |
| --- | --- | --- |
| [forbidden-words.md](forbidden-words.md) | 使わない言い回しと、その言い換え（冗長な言い回し、定型の言い回し） | `FW-` |
| [grammar.md](grammar.md) | 文法・文体（文末、接続と助詞、否定、語の形、敬語、文の長さ） | `GRM-` |
| [notation.md](notation.md) | 表記（スペース、英数字、漢字と仮名、記号、見えない文字） | `NOT-` |
| [markup.md](markup.md) | Markdown記法（見出し、箇条書、コードブロック、リンク、表など） | `MKD-` |
| [structure.md](structure.md) | 構成（見出しの文言、数の予告と項目の数、日付と曜日） | `STR-` |
| [paper.md](paper.md) | 論文だけのルール（図表、数値、参考文献、章の中身）。`score.mjs`に`--paper`を付けたときと、LaTeXの原稿だけで検査する | `PCK-` |

## 1ルールの書き方

各ルールは次の型で書く。項目の順序と名前は変えない。

```markdown
### FW-001 ルールの要約（「〜しない」「〜にする」の形で書く）

- ルール：何をどうするかを1〜2文で書く
- 理由：そのルールで読み手が得をする点を書く
- 出典：資料の略称と該当箇所
- 判定：機械（textlint：<ルール名>）
- 重要度：推奨
- 確度：高
- 例：「失敗例」→「成功例」
```

- 見出しは`### <ID> <要約>`の形に固定する。`evaluators/score.mjs`はIDで違反を返す
- 項目名の後のコロンは全角の「：」で書き、後ろにスペースを入れない
- 論文だけのルールには、「出典」の次に「適用：論文」の行を足す。`score.mjs`は、この行のあるルールを、`--paper`のときとLaTeXの原稿だけで使う
- 「重要度」と「確度」は、`score.mjs`が違反の`severity`と`confidence`にそのまま出す。値は次の表から選ぶ

| 項目 | 値 | 意味 |
| --- | --- | --- |
| 重要度 | 誤り | 正しい形が決まっていて、違反を読み手が誤りと受け取る（誤字、二重敬語、日付と曜日の食い違いなど） |
| 重要度 | 推奨 | 読みやすさや表記の統一のための決まりで、違反しても誤りとまでは言えない |
| 確度 | 高 | 指摘は、ほぼ確実にルールの違反である |
| 確度 | 中 | 文脈によっては違反でない箇所も指摘する。直す前に、指摘を読んで確かめる |

## IDの採番

- ファイルごとのprefixに3桁の連番を付ける（例：`FW-001`、`GRM-015`、`NOT-022`）
- 削除したルールの番号は再利用しない。番号が飛んでいるのは、使わなくなったルールを消したためである
- 各ファイルでは、ルールを節（`##`）に分けて置く。節の中は、IDの小さい順に並べる

## 判定の書き方

「判定」は`機械（<ツール>：<ルール名>）`の形で書く。`evaluators/score.mjs`は、この欄からルールIDと判定手段の対応を作る。

- textlintのルール名は、パッケージ名の`textlint-rule-`prefixを除いた形で書く（例：`no-dropping-the-ra`）
- markdownlintのルール名はMD番号で書く（例：`MD004`）
- prh辞書で判定するルールは`機械（textlint：prh）`と書く。辞書の項目にルールIDを書き、採点結果ではそのIDを返す
- `evaluators/custom-rules/`に置いた自前のtextlintルールは、ルール名の前に`docs-rules/`を付ける。例は`機械（textlint：docs-rules/grm-001）`である
- LaTeXのソースを直接見るルールは、`latex：pck-001`のように書く。検査は`evaluators/lib/latex.mjs`に書く
- 判定手段が複数あるときは「、」で区切って並べる。ツールが違うときは、ツール名ごとに続けて並べる（例：`機械（markdownlint：MD034、textlint：docs-rules/mkd-010）`）

## 出典の書き方

- 原文の文章は写さず、自分の文章で書き直す。textlintなどのルールセットの説明文やエラーメッセージも写さない
- 複数の資料が根拠になるときは「、」で区切って並べる

各ファイルでは次の略称を使う。

| 略称 | 資料 | 箇所の書き方 |
| --- | --- | --- |
| 公用文作成の考え方 | 文化審議会建議『公用文作成の考え方』（令和4年1月7日） | 建議本文の項目番号（例：`Ⅱ5ウ(イ)`） |
| JTFスタイルガイド | 日本翻訳連盟『JTF日本語標準スタイルガイド』第4.0版 | 第4.0版の本文の項目番号（例：`2.3.1`） |
| textlint | textlint-rule-preset-ja-technical-writing、textlint-rule-preset-jtf-style、textlint-rule-preset-ja-spacing内の各ルール | ルール名（例：`textlint：no-hankaku-kana`） |
| CommonMark Spec | CommonMark Spec 第0.31.2版（2024年1月28日） | 節番号（例：`4.2`） |
| markdownlint | markdownlintの各ルール | MD番号（例：`MD004`） |
| デジタル庁デザインシステム | デジタル庁『デジタル庁デザインシステム』（Markdown版、2026年10月21日版） | ページの名前（例：`リンクテキスト`） |
| 国語審議会の審議経過報告 | 第20期国語審議会『新しい時代に応じた国語施策について（審議経過報告）』（平成7年11月） | 報告の項目番号（例：`Ⅰ4(1)ア`） |
| 敬語の指針 | 文化審議会答申『敬語の指針』（平成19年2月2日） | 章・節・項目の番号（例：`第2章第2の6(2)`） |
| yomiyasu | [nanaism/yomiyasu](https://github.com/nanaism/yomiyasu)（コミット3979c75、2026年11月25日） | ファイルと、節の番号か名前（例：`` `references/slop-catalog.md` 6 ``） |
| natural-japanese | [coji/natural-japanese](https://github.com/coji/natural-japanese)（コミット840bd40、2026年11月6日） | `skills/natural-japanese/`からのファイルと、節の番号（例：`` `SKILL.md` 2 ``） |
| chaff | [isamu/lab](https://github.com/isamu/lab)のchaff（コミット843497a、2026年11月29日） | ルールのファイル（例：`` `text/packages/chaff/rules/date-weekday-mismatch.yaml` ``） |
| documentation-guidelines | [enunun/system-development-skills](https://github.com/enunun/system-development-skills)の`skills/documentation-guidelines/SKILL.md`（コミット7982b97、2026年12月13日） | 項目の番号（例：`6`） |
| 「AIくささ」の指摘まとめ | piijey[「AIくささ」の指摘まとめ 2026年版](https://qiita.com/piijey/items/5e60a15028b305d2f285)（Qiita、2026年12月30日） | 見出しの名前（例：`` `修正の難しさ` ``） |
| nihongo | [AnIT012/nihongo](https://github.com/AnIT012/nihongo)（コミットd9b377c、2026年12月30日） | `nihongo/`からのファイルと、節の名前か番号（例：`` `references/review.md` 直す深さ ``） |
| 生成した記事の見直し | AIが下書きした記事を読み返し、不自然な箇所を挙げた記録（2027年1月1日。公開された資料ではない） | 書かない |
| 論文執筆のチェックリスト | 論文の執筆で使うチェックリスト（2026年12月22日に受け取った版。公開された資料ではない） | 章の名前（例：`評価実験`） |

『公用文作成の考え方』、国語審議会の審議経過報告、『敬語の指針』から書き直したルールは、文化庁の資料を基に編集・加工したものである。これらの資料は文部科学省ウェブサイト利用規約に従う。yomiyasu、natural-japanese、chaff、documentation-guidelines、nihongoは、どれもMITライセンスで公開されている。docs-rulesはその考え方を参考にし、文章は写さずに書き直した。「AIくささ」の指摘まとめには利用条件の記載がないため、考え方だけを参考にし、文章と例は写していない。デジタル庁デザインシステムから書き直したルールは、同資料を基に編集・加工したものである。同資料は公共データ利用規約（PDL1.0）に従う。
