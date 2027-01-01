# 表記のケース

[rules/notation.md](../../skills/docs-rules/rules/notation.md)のルールごとの誤例（ng）と正例（ok）。書き方は[README.md](README.md)を参照。

## NOT-022

```markdown ng
Claude Code の設定を 3 か所変える。
```

```markdown ok
Claude Codeの設定を3か所変える。
```

## NOT-023

```markdown ng
設定を 変更する。
```

```markdown ng
データ{{U+3000}}ベースを作る。
```

```markdown ok
設定を変更する。
```

## NOT-024

```markdown ng
設定 （初期値） を使う。
```

```markdown ok
設定（初期値）を使う。
```

## NOT-001

```markdown ng
ｻｰﾊﾞｰを再起動する。
```

```markdown ok
サーバーを再起動する。
```

```markdown ok
キーと差し込み用のプレースホルダーを残す。
```

## NOT-015

```markdown ng
手順１を見る。
```

```markdown ok
手順1を見る。
```

## NOT-040

```markdown ng
文化審議会国語分科会報告書を読む。
```

```markdown ok
文化審議会の国語分科会の報告書を読む。
```

## NOT-041

```markdown ng
サーバを再起動した。サーバーの設定も見た。
```

```markdown ok
サーバーを再起動した。サーバーレスの設定も見た。
```

## NOT-042

```markdown ng
確認して下さい。
```

```markdown ng
変更する事が出来る。
```

```markdown ok
確認してください。
```

```markdown ng
予め設定を見る。
```

```markdown ok
同じ基準で見る。賞状を頂く。
```

```markdown ok
段落の語をまとめて見る。前後と合わせて見る。行為について見れば分かる。
```

```markdown ok
申請書及び添付書類又は写しを提出する。結果を御報告いたします。
```

## NOT-043

```markdown ng
的を得た説明だった。
```

```markdown ng
関数は値を返却する。
```

```markdown ok
的を射た説明だった。
```

```markdown ok
管理者以外と共有しない。
```

## NOT-046

```markdown ng
確認を行なう。
```

```markdown ng
作業が終る。設定が変る。
```

```markdown ng
その代りに使う。
```

```markdown ok
確認を行う。作業が終わる。設定が変わる。
```

```markdown ok
相当らしい。大変らしい。費用の見積り。財産の差押え。
```

## NOT-047

```markdown ng
蝋燭の火が消えた。
```

```markdown ok
ろうそくの火が消えた。
```

```markdown ok
塗装の剝離を〇〇課に頼む。
```

## NOT-048

```markdown ng
設定（初期値を見る。
```

```markdown ng
「設定を開く。
```

```markdown ok
設定（初期値）を見る。「設定」を開く。
```

## NOT-002

```markdown ng
設定を変更した．
```

```markdown ok
設定を変更した。
```

論文では、図表のキャプションと参考文献の節を見ない。本文は見る。

```markdown ok paper
# 題名

![流れ](a.png)

図1：手法の概要

## 参考文献

[1] 山田太郎, 鈴木花子. 文書の校正. 言語研究, pp. 1-8, 2024.
```

```markdown ng paper
# 題名

設定を変更した．

## 参考文献

[1] 山田太郎. 文書の校正. 言語研究, pp. 1-8, 2024.
```

## NOT-003

```markdown ng
期限に間に合った!
```

```markdown ng
準備はできた?次へ進む。
```

```markdown ng
本当か⁉次へ進む。
```

```markdown ok
期限に間に合った！準備はできた？本当か！？
```

欧文と演算子の符号、記号そのものを指す符号、引用の中の符号は、半角のままでよい。

```markdown ok
# 見本の文書

半角の「!」は使わない。Yahoo!ニュースで「What?」という見出しを見た。条件は値!=3である。

> 準備はできた?
```

太字やリンクの直後の符号も、全角に直す。URLの中の符号は、直すとリンクが切れるため、半角のままにする。

```markdown ng
それは**本当**?次へ進む。
```

```markdown ok
<https://example.com/検索?page=1>を見る。
```

## NOT-038

```markdown ng
設定を変える——それが近道だ。
```

```markdown ok
設定を変えるのが近道だ。
```

## NOT-039

```markdown ng
作業が終わった🎉
```

```markdown ok
作業が終わった。
```

```markdown ok
## 🎉 終わった作業
```

## NOT-044

```markdown ng
設定（初期値）と設定(既定)と設定(任意)を見る。
```

```markdown ok
設定（初期値）と設定（任意）を見る。
```

```markdown ok
公用文作成の考え方のⅡ5ウ(イ)と（ア）を見る。
```

半角にそろっていても、和文の中の記号は全角に直す。

```markdown ng
設定(既定)と設定(任意)を見る。
```

```markdown ng
対象:利用者の全員
```

```markdown ng
詳細([設定の一覧](https://example.com/a))を見る。
```

太字のラベルの後のコロンも、全角に直す。

```markdown ng
- **対象**: 利用者の全員
```

対になる括弧は、中にコードがあっても両方を指摘する。片方だけを直させないため、片方が全角の例で、残りの半角を指摘するかを確かめる。

```markdown ng
- 値を選ぶ（既定は`a`)
```

URLの中の括弧とコロンは、半角のままでよい。

```markdown ok
- <https://ja.wikipedia.org/wiki/筑波山_(茨城県)>
- [筑波山](https://ja.wikipedia.org/wiki/筑波山_(茨城県))
- <https://example.com/会議:2027>
```

```markdown ok
Node.js (v18)で動かし、10:30にf(x)を求める。
```

英文に和文の語を引いただけの行は、半角のままでよい。

```markdown ok
Avoid stock phrases (「いかがでしたか」) in the text.
```

引用ブロックの中の記号は、指摘しない（#36）。

```markdown ok
# 見本の文書

設定（初期値）を見る。設定（任意）もある。設定（必須）もある。

> 値は、距離 × sin(方位) で求めてください。
```

```markdown ng
設定（初期値）と設定(既定)と設定（任意）を見る。

> 値は、距離 × sin(方位) で求めてください。
```

## NOT-045

```markdown ng
期間は1日〜3日と3日～5日である。
```

```markdown ok
期間は1日〜3日と3日〜5日である。
```

```markdown ng
会議は1時~2時に開く。
```

半角の「~」が二つあると、間が取り消し線として読まれる。

```markdown ng
1日~3日と5日~7日に開く。
```

前後に半角スペースを入れた範囲、割合の範囲、終わりのない範囲も、全角に直す。

```markdown ng
会議は10:00 ~ 12:00に開く。
```

```markdown ng
価格を10%~20%下げる。
```

```markdown ng
- 受付は10:00~
```

```markdown ok
`1~2`と~/devとHEAD~1を見る。~~古い記述~~は消した。作業は ~5分で終わる。<https://example.com/東京~1>も見る。
```

## NOT-037

```markdown ng
設定を{{U+200B}}変える。
```

```markdown ok
設定を変える。
```
