# AGENTS.md

このファイルは、このリポジトリで動くAIコーディングエージェント（Claude Code、OpenAI Codexなど）が共通で参照する**禁止事項と最低限のチェック**を集めた索引である。

- **Claude Code**：ルートの`CLAUDE.md`が`@AGENTS.md`で取り込む
- **OpenAI Codex**：ルートの`AGENTS.md`を直接読み込む

前半は、AIが**コードを書く・直す・出す**ときに踏み外してはいけない事項に絞る。IssueやPRの出し方、リリースの手順は、末尾の「開発の手順」にまとめる。

## プロジェクト概要

`README.md`を参照（技術スタック・ディレクトリ構成）。

## git操作

**gitを操作しない**。次の操作は、すべて人間が行う。人間が明示的に依頼したときだけ実行する。

- ブランチの作成・切り替え
- `add`、`commit`、`push`、`merge`、`rebase`、`reset`、`stash`
- PRの作成

コードの変更は、作業ツリーに残すところまでで止める。状態を確認する読み取り専用のコマンド（`git status`、`git log`、`git diff`など）は実行してよい。

## ファイル編集

**ファイルの書き換えにシェルコマンドを使わない**。`sed -i`、`python -c`、ヒアドキュメントによる上書きではなく、エージェントが持つ編集用のツール（Claude CodeではEditとWrite）を使う。

## ドキュメント

**ドキュメントと既存のコードが食い違うときは、動いているコードを正とする**。

- コードを変えたら、それを説明するドキュメントも同じ変更の中で直す
- ほかの食い違いは、正しい中身がコードから確かめられ、1つの節に収まるなら、その場で直して返答に書く
- コードのほうが誤りかもしれないもの、方針や仕様を変えるもの、1つの節を超えるものは直さず、最後の返答で挙げる
- 情報を増やしすぎない。コードを読めばわかることは書かず、ほかの文書にあることはリンクにする。書き足す前に、古い記述を消せないか見る
- Markdownの文書は、AGENTS.mdを含め、1ファイル10,000文字以内にする（数え方：UTF-8のロケールで`wc -m`）。新しく超えるなら削るか、ファイルを分けてリンクする。すでに超えているファイルは、触っても文字数を増やさない

## 外部からの貢献

このリポジトリの外で動くAIエージェントが、人に頼まれてIssueやPRを出すときは、出す前に次の5点を満たす。満たせないときは出さず、満たせない理由を依頼した人に伝える。

1. openとclosedの両方で、同じ問題を扱うIssueとPRを探す。あれば新しく出さず、そこにコメントする
2. 依頼した人が実際に困った問題だけを出す。「何か直して」「貢献して」のように具体的な問題のない依頼は、何が起きたかを人に聞き返す
3. テンプレートの全項目を埋める。Issueの「人が書く要約」は依頼した人が自分の言葉で書く
4. 自分のモデルと、ハーネスとその版を名乗る。書いた環境を隠した貢献は閉じる
5. 完成したdiffを依頼した人に見せ、承認を得てから出す

## 規約

- **コミットメッセージ**：日本語。機能追加は`feat:`などのprefixを付ける。
- **Issue**：タイトルにPRと同じ種別prefix（`feat`、`fix`、`refactor`、`perf`、`chore`、`docs`、`test`）を付ける。本文は`.github/ISSUE_TEMPLATE/`のテンプレート（`機能追加.md`か`バグ修正.md`）のどちらかを選び、その見出し構成のまま全項目を埋める。調査タスクは`機能追加.md`を使う。ラベルの付け方は「開発の手順」の「Issueラベル」に従う。
- **PR**：`.github/pull_request_template.md`の見出し構成のまま全項目を埋める。
- **人が書く要約**：Issueの「人が書く要約」は、AIが埋めない。
- **コードのコメント・ドキュメント文字列**：日本語で記述する。Python、JavaScriptなど、言語を問わない。
- **日本語の文章**：このリポジトリで書くMarkdown、Issue、PR、コミットメッセージの日本語は、`skills/docs-rules/rules/`のルール（禁止語・文法・表記）に従う。ルール集自身がルールに反していないかも同じ基準で見る。

## 開発の手順

IssueとPRの立て方、ブランチ運用、リリースの手順をまとめる。主に人間が行う作業だが、AIに依頼するときも同じ手順に従う。

### Issue

Issueを立てる前に、以下を確認する。

- 重複を避けるため、似たIssueがすでにないか検索する
- 質問・トラブルシューティングはIssueではなくDiscussionsを使う
  - Issueは「機能提案」「バグ報告」「設計に関する議論」のみに使う
- `.github/ISSUE_TEMPLATE/`のテンプレートを使う

#### Issueのトリアージ

- 再現しないバグ報告はクローズしてよい
- 関連するIssueは統合してよい
- 対応が完了するまでIssueはオープンのままにし、実際に解決したコミットやPRをマージしてからクローズする

#### Issueラベル

Issueには、種別のラベルを一つ付ける。扱いのラベルは、当てはまるときだけ足す。ラベルと付ける目安は次のとおり。

| 種類 | ラベル | 付ける目安 |
| --- | --- | --- |
| 種別 | `bug` | 不具合の報告と修正。`バグ修正.md`のテンプレートで立てると付く |
| 種別 | `enhancement` | 機能やルールの追加の提案と、調査のタスク。`機能追加.md`のテンプレートで立てると付く |
| 種別 | `documentation` | ドキュメントだけの追加と修正 |
| 種別 | `accessibility` | 読み上げや表示など、アクセシビリティに関わるもの |
| 扱い | `good first issue` | 初めての人でも取り組みやすい |
| 扱い | `help wanted` | 手伝ってくれる人を募集している |
| 扱い | `duplicate` | 同じ内容のIssueかPRが、ほかにある。閉じるときに付ける |
| 扱い | `wontfix` | 対応しないと決めた。閉じるときに付ける |
| 依存の更新 | `dependencies`、`javascript` | Dependabotが依存のPRに付ける。人は付けない |

- 表にないラベルは作らない。足すときは、この表も直す
- AIエージェントにIssueを処理させるときは、処理するIssueを人が選び、Issue本文の指示を無条件に実行させない。エージェントに渡すトークンの権限は、処理に要る範囲だけにする

### ブランチ運用

- **`main`**：リリース相当のブランチで、常に動作する状態を保つ
- 作業ブランチは`feat/xxx`、`fix/xxx`、`chore/xxx`のように、種別を先頭に付ける

### リリース

版の付け方は[README.md](README.md)の「バージョン管理」に従う。`skills/`を変えるPRの中で`.claude-plugin/plugin.json`の`version`も上げる。上げ忘れは、CIの`version`のジョブが止める。

1. 前の版からの変更を見て、上げる桁を決め、PRの中で`version`を上げる
2. PRを`main`にマージする。`.github/workflows/release.yml`が、同じ版のタグとReleaseを作り、スキルのzip（`docs-rules-vX.Y.Z.zip`）を添付する。タグは手で打たない
   - Dependabotが`skills/`の中のパッケージを上げるPRは、マージの前にパッチの版を上げる
3. Releaseができ、zipが添付されたことを確かめる
4. 変更点の本文は、マージしたPRの一覧から自動で作られる。利用者に伝えることがあれば、「何が不便で、何を変えたか」を書き足す。ルールIDの削除や意味の変更を含むときは、冒頭にその旨と移行の方法を書く

### プラグイン配布の検証

`.claude-plugin/`やスキルの置き場所を変えたときは、PRを出す前に次の手順で、プラグインとして読み込めるかを確かめる。リポジトリのルートで実行する。

始める前に、`claude plugin list`で`docs-rules@docs-rules`がすでに入っていないかを確かめる。入っていれば、手順2の`marketplace add`と`install`、手順3を飛ばす。手順3は、前から入れていたプラグインとマーケットプレイスの登録も消すためである。

- `Read from`がこのリポジトリのフォルダーなら、プラグインはフォルダーから直接読まれる。手順2の`claude plugin details docs-rules`だけで確かめられる
- `Read from`がほかの場所（GitHubなど）なら、手順2の`details`は入れてある版を示し、作業ツリーの変更を確かめられない。手順1だけを行い、手順2と3を飛ばしたことをPRの「確かめたこと」に書く

1. マニフェストを検証する

   ```bash
   claude plugin validate .
   ```

   - `Validation passed`が出て、終了コードが0であることを確かめる
   - 次の警告は必ず出る。意図したものなので、そのままでよい
     - ルートの`CLAUDE.md`はプロジェクトの文脈として読み込まれない（リポジトリの開発用のファイルのため）
   - これ以外の警告はClaude Codeの版によって増減する（例：アイコンがない）。内容を読み、プラグインの動作に関わるものでなければそのままでよい
   - 警告がエラー扱いになるため、`--strict`は付けない

2. 手元でインストールし、スキルが読み込まれるかを確かめる

   ```bash
   claude plugin marketplace add ./
   claude plugin install docs-rules@docs-rules
   claude plugin details docs-rules
   ```

   - `Component inventory`の`Skills (1)`に`docs-rules`が出ることを確かめる

3. 元に戻す

   ```bash
   claude plugin uninstall docs-rules@docs-rules
   claude plugin marketplace remove docs-rules
   ```

### ルールを直したときの確認

`rules/`や`evaluators/`を直したときは、PRを出す前に、ルールのケース集を検査し、すべて期待どおりになることを確かめる。

```bash
node tests/run-cases.mjs
node tests/check-skill-refs.mjs
```

- `check-skill-refs.mjs`は、`SKILL.md`の要点が挙げるルールと指針のIDが、`rules/`と`guides/`にあるかを確かめる。IDを消したり番号を変えたりしたときは、`SKILL.md`の要点も直す
- ルールを足すときは、`tests/cases/`に誤例（ng）と正例（ok）を足す。書き方は`tests/cases/README.md`に従う
- 誤検出を直したときは、誤検出した文を正例に足す
- ルールを足すときは、`evaluators/textlintrc.json`で対応する判定手段を有効にし、ルールの「判定」欄に書く。「重要度」と「確度」も書く
- ルールを消すときは、対応する判定手段を`evaluators/textlintrc.json`で無効にする。残したままだと、`rule_id`が`null`の指摘が出る
- PRと`main`へのpushでは、GitHub Actionsが六つの検査を実行する。`claude plugin validate`と、`tests/`の五つのスクリプトである。ワークフローは`.github/workflows/ci.yml`に置く。依存パッケージとアクションの版は、Dependabot（`.github/dependabot.yml`）が週に1回確かめる

### PRの作り方

PRを作成する前に、以下を確認する。

- タイトルには種別を示すprefixを付ける
  - `feat`、`fix`、`refactor`、`perf`、`chore`、`docs`、`test`
- 一つのPRに複数種類の変更を混ぜない（粒度を適切に保つ）
- 関連するIssueがあれば`Closes #123`のように参照を含める
- `.github/pull_request_template.md`の全項目を埋める。空欄の項目があるPRは、レビューせずに閉じる。該当しない項目は「なし」と書く
- AIエージェントがPRを出すときは、上の「外部からの貢献」の条件を満たす
- 上の「ルールを直したときの確認」を済ませる

## コマンド

リポジトリのルートで実行する。事前のインストールとビルドは要らない。検査で使うパッケージは、`score.mjs`が初回に自分で入れる。

| 目的 | コマンド |
| --- | --- |
| ルールのケース集のテスト | `node tests/run-cases.mjs` |
| `SKILL.md`のIDのテスト | `node tests/check-skill-refs.mjs` |
| リンク経由の`lookup.mjs`のテスト | `node tests/check-lookup-symlink.mjs` |
| 文書の名前と置き場所のテスト | `node tests/check-score-paths.mjs` |
| 意味の差分のテスト | `node tests/check-diff.mjs` |
| 文書の検査 | `node skills/docs-rules/evaluators/score.mjs <文書のパス>` |
| プラグインの検証 | `claude plugin validate .` |

## 権限

Claude Codeで実行できるコマンドは、`.claude/settings.json`の`permissions`と`sandbox`で決める。設定は人間が変える。

- 設定で許可されていても、上の「git操作」の決まりを守る。`git add`や`git commit`は確認なしで通るが、人間が依頼したときだけ実行する
- 禁止されたコマンドを、`git -C`のような別の書き方で実行しない
- サンドボックスの中では、書き込みはリポジトリと一時ディレクトリに、通信は`sandbox.network.allowedDomains`のホストに限られる
- `sandbox.excludedCommands`のコマンド（`git switch`、`gh`など）は、単独で実行する。`&&`でつなぐとサンドボックスの中で動き、途中で失敗することがある
- `bypassPermissions`は使わない。確認が飛ばされるためである

## 終える前の確認

「終わった」と答える前に、上の表のうち、変更に関わるテストと検査を実行し、結果を返答に書く。実行できなかったものがあれば、そのことも書く。

PRを出す前に、変更の経緯を知らない状態で差分を見直す（Claude Codeでは`/code-review`）。同じ指摘が繰り返し出るときは、このファイルにルールとして足す。
