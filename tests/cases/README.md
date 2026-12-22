# ケース集

`skills/docs-rules/rules/`のルールごとに、誤例（ng）と正例（ok）を置く。`tests/run-cases.mjs`が、各例を`score.mjs`で検査し、期待どおりかを確かめる。

```bash
node tests/run-cases.mjs
```

PRと`main`へのpushでは、GitHub Actionsが同じコマンドを実行する。

## 書き方

ルールのファイルと同じ名前のファイルに、`## <ルールID>`の節を置く。節の中に、情報文字列を`markdown ng`か`markdown ok`にしたコードブロックを書く。コードブロック1個が、文書1件になる。

````markdown
## FW-001

```markdown ng
設定を変更することができる。
```

```markdown ok
設定を変更できる。
```
````

- ngの例では、そのルールIDの違反が出ることを確かめる
- okの例では、そのルールIDの違反が出ないことを確かめる。ほかのルールの違反は見ない
- どちらの例でも、ルールIDのない指摘（`rule_id`が`null`）が出たら失敗にする。依存の版上げで判定手段が増え、どのルールにも対応していないときに気付くため
- ルールごとに、ngとokを一つ以上置く。ルールを足したときは、ここにも例を足す。足していないと`run-cases.mjs`が失敗する
- 誤検出を直したときは、誤検出した文をokの例に足す。直した誤検出が戻っていないかを、後で確かめられる
- IssueやPRの本文として検査する例は、情報文字列の末尾に`body`を付ける（`markdown ok body`）。`score.mjs`に`--body`を付けて検査する
- 論文だけのルールの例は、末尾に`paper`を付ける（`markdown ng paper`）。`score.mjs`に`--paper`を付けて検査する
- LaTeXの原稿の例は、情報文字列を`latex ng`か`latex ok`にし、`paper-latex.md`に置く。bibファイルが要る例は、`filecontents`環境で中に書く
- プレーンテキスト（`.txt`）の例は、情報文字列を`text ng`か`text ok`にする
- 中にコードブロックを含む例は、外側を「````」で囲む
- 行末の空白や見えない文字は、`{{U+0020}}`のように文字の番号で書く。`run-cases.mjs`がその文字に置き換える
