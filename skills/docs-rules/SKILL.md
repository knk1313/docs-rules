---
name: docs-rules
description: 日本語のMarkdown文書をファイルとして書く・直すときに使う。README、手順書、報告、仕様、議事録、論文、IssueやPRの本文などを書くとき、「文書にして」「書き直して」「校正して」「この説明文を直して」と依頼されたときに、表記・文体・Markdown記法のルールに沿って書き、機械の検査で確かめるための手順。チャットでの短い返答や、ファイルを作らない要約には使わない。
---

# docs-rules

Write Japanese documents to shared rules and verify them by machine. Machine-checked rules are in `rules/`; judgment-based guidelines are in `guides/`. This file holds the pre-writing key points and the checking procedure. Do not read the rules and guidelines through; read only the sections you need.

Write the documents, the report, and your replies in Japanese.

`<スキルのディレクトリ>` (skill directory) is the absolute path of the directory containing this SKILL.md. Claude Code shows it as "Base directory for this skill" when it loads the skill.

## 1. Learn the key points before writing (書く前の要点を押さえる)

Do not read `rules/` or `guides/` before writing. After writing, the machine checks the `rules/` rules in "3. Check and fix", and you read only the sections of the violated rules. Before writing, follow only these key points.

Avoid patterns common in generated text that machines detect poorly.

- Put the conclusion first. Do not open with a preamble such as 「本稿では」. Do not repeat a summary of the body at the end (WRT-003, WRT-007)
- Make one point per sentence (WRT-008)
- Vary the length and structure of sections to fit the content, and do not repeat the same pattern 3 times in a row (WRT-005)
- Write cause and history as prose; use bullets only for independent items (WRT-006)
- Do not negate something nobody said, in the form 「AではなくB」 (not A but B). Do not list 3 items just for rhythm (WRT-018, WRT-019)
- Do not use stock phrases, exaggeration, or words with no fixed meaning such as 「温度感」; write what changes and how (WRT-015, WRT-016)
- Do not make a tool the subject and write 「寄り添う」 or 「支える」. Do not get by with metaphorical verbs (WRT-020)
- State verified facts flatly, and mark guesses and unverified points as such (WRT-017)
- Explain technical terms and abbreviations at first use (WRT-013)
- When revising an existing document, do not add content absent from the original or change the degree of certainty (WRT-002)

Also avoid the violations the checks often report. This reduces later fixes.

- Do not mix 常体 and 敬体 (plain and polite style) (GRM-001)
- Keep each sentence within 100 characters, with at most 3 読点 (「、」) (GRM-022, GRM-023)
- Do not repeat the same particle within a sentence, and do not chain 3 or more nouns with 「の」 (GRM-005)
- Do not put a space between full-width and half-width characters. Use 「。」 and 「、」 for punctuation (NOT-022, NOT-002)
- Do not run 7 or more kanji together (NOT-040)
- Do not write a long form where 「〜できる」 is enough, and do not attach 「〜を行う」 to action nouns (FW-001, FW-002)
- Do not start a paragraph with a bold label and a colon (MKD-015)

Decide the document's role from its reader and purpose, and read only that guideline section (WRT-001). Skip this for short documents and fixes of a few lines.

```bash
node <スキルのディレクトリ>/evaluators/lookup.mjs DOC-002
```

| ID | Document role (文書の役割) |
| --- | --- |
| DOC-001 | README |
| DOC-002 | 手順書とガイド (procedures and guides) |
| DOC-003 | 仕様と設計の文書 (specs and design documents) |
| DOC-004 | 調査と分析の報告 (research and analysis reports) |
| DOC-005 | 議事録 (meeting minutes) |
| DOC-006 | 提案と検討のメモ (proposal and consideration memos) |
| DOC-007 | 作業の報告とまとめ (work reports and summaries) |
| DOC-008 | IssueとPR (Issues and PRs) |
| DOC-009 | リリースノートと変更履歴 (release notes and changelogs) |
| DOC-010 | 論文 (academic papers) |

For academic papers, also read `guides/paper.md` through.

To check a key-point guideline in detail, pass its ID to the same command (example: `lookup.mjs WRT-005 WRT-018`).

## 2. Write

Write according to the key points and the role section you read. Save the document to a file.

When revising an existing document (「校正して」「書き直して」), copy the original to another file before editing. Use the copy later in "6. Check for differences in meaning".

## 3. Check and fix

1. Run `node <スキルのディレクトリ>/evaluators/score.mjs <文書のパス> > <JSONのパス>` and save the output to a file. Put the JSON path in a working location separate from the document
2. If there are violations, read only the violated rule sections with `node <スキルのディレクトリ>/evaluators/lookup.mjs --violations <JSONのパス>`
3. Fix the `violations` in the output JSON. Locate each one by its `rule_id`, `line`, and `excerpt`, and fix it following the section you read and its `fix`. For violations whose `rule_id` is `null`, follow the tool message (`message`)
4. Check again after fixing. Repeat until no violations remain or the same violation remains twice in a row. Repeat at most 3 times. Read a section only when a violation with a new rule ID appears

- Check Issue and PR bodies with `--body` added to `score.mjs`. The title goes in a separate field, so a body not starting with a level-1 heading is not flagged
- Check academic papers with `--paper` added to `score.mjs`. This adds the paper-only rules (`PCK-`), such as figure and table captions and references
- LaTeX manuscripts (`.tex`) can be passed as they are, without `--paper`. If chapters are in separate files, pass the main file and all the chapter files. `fix` is a suggestion for the extracted body text, so keep the math and commands when fixing
- Exit codes: 0 means no violations, 1 violations, 2 bad arguments, 3 the tool could not run. On 2, fix the arguments
- If `node` is missing or the exit code is 3, skip the check and say so in the report. Only in this case, read the 5 files in `rules/` (`notation.md`, `grammar.md`, `forbidden-words.md`, `markup.md`, `structure.md`) and check by eye. For academic papers, also read `paper.md`
- For detailed usage, see `evaluators/README.md`

## 4. Fix according to severity and confidence

Each violation carries the rule's severity (`severity`) and confidence (`confidence`).

- Fix violations with `severity` 「誤り」 (error) first. Fix 「推奨」 (recommended) ones after
- For violations with `confidence` 「中」 (medium), read the passage before fixing and confirm it really breaks the rule. If it does not, leave it and record it under 「残した指摘」 (findings left in place) in the report
- Do not fix places where a fix would change the meaning, such as proper nouns and quotations

## 5. Confirm the majority form

Rules that unify notation within a document (NOT-044, NOT-045) unify to the more frequent form. When the more frequent form is under 70%, `message` says 「どちらにそろえるかを利用者に確かめる」 (ask the user which form to use).

- Do not fix this finding; ask the user which form to use. When asking, show the count of each form given in `message`
- Unify to the form the user chooses, then check again
- When you cannot ask (for example mid-task where you cannot wait for a reply), leave it unfixed and record it under 「残した指摘」 in the report

## 6. Check for differences in meaning (意味の差分を確かめる)

After revising an existing document, confirm that the meaning did not change. Skip this for newly written documents.

1. Run `node <スキルのディレクトリ>/evaluators/diff.mjs <直す前の文書> <直した後の文書>` (original, revised)
2. For each word in the output `changes`, compare the `lines_before` lines of the original with the `lines_after` lines of the revision. The 5 kinds compared are numbers, dates and times, negations, certainty (「必ず」「おそらく」 and so on), and alphabetic text, code, and URLs
3. Restore the original form for changes in meaning that were not requested (a number changed, a negation disappeared, 「おそらく」 disappeared and the statement became definite, and so on). Keep changes that were requested

- Exit codes: 0 means no changed words, 1 changed words, 2 bad arguments
- Forms changed by notation rules (full-width and half-width digits, 「しません」 and 「しない」, and so on) count as the same word, so they do not appear

## 7. Have a reader without context read it (文脈のない読み手に読ませる)

When you newly wrote or substantially rewrote a document others will read (README, procedure, report, spec), have a reader who does not know how it was written read it. Skip this for short replies and fixes of a few lines.

1. Start a subagent. Do not pass the conversation history or the request; pass only the document path and the following request text

   ```text
   次の文書を、初めて読む読み手として読んでください。書き手の意図は知らないものとします。
   次の3つを、該当箇所の引用と一緒に箇条書で挙げてください。直し方は書かなくてかまいません。
   - 説明のないまま使われている用語や略語
   - 何を指すかが決まらない語（「これ」「上記」「その設定」など）
   - 前の文から次の文へのつながりが分からない箇所や、手順の抜け
   該当がなければ「なし」とだけ答えてください。
   文書：<文書の絶対パス>
   ```

2. Read the listed places and fix whatever the document lacks. Do not change places that are only the reader's misreading and need no fix
3. After fixing, run the check in 3 again

- In environments that cannot start a subagent (such as claude.ai), skip this and say so in the report

## 8. Report

Give the user the check results in a reply separate from the document.

```text
検査の結果：直した違反5件（NOT-022、FW-001ほか）、残った違反1件
- 残った違反：GRM-005「担当者に今日中に」（2回続けて残った）
- 残した指摘：GRM-021「取らせていただけますか」（許可を求める本来の使い方）
意味の差分：数値と否定の変化なし。「おそらく」が消えていたため戻した
文脈のない読み手：用語「prh」の説明がないと指摘され、初出に説明を足した
```

- If there were no violations from the start, write the single line 「検査の結果：違反なし」
- If you skipped the check, note that on the first line
- If you did not do 6 or 7, omit that line. If the environment prevented it, say so

## 9. Record improvement candidates (改善点の候補を残す)

When you notice a flaw in a rule or check, add it to the report as an improvement candidate. If there are none, write nothing. A candidate arises in these three cases.

- 誤検出 (false positive): the check flagged a place that does not break the rule
- 直せない違反 (unfixable violation): the same violation remained twice in a row
- 手で直した箇所 (hand-fixed place): among the places the user fixed after your output, those caused by a missing rule

When a `guides/` guideline did not fit or was insufficient, also make it a candidate with its guideline ID (`WRT-`, `DOC-`, `PAP-`).

```text
改善点の候補：GRM-005（誤検出）「表示が崩れる不具合が見つかった」の二つの「が」を指摘したが、別々の述語に掛かる
```

After writing the report, if `<スキルのディレクトリ>/../docs-rules-feedback/scripts/feedback.mjs` exists, save the candidates one at a time.

- Command: `node <そのパス> add '<JSON>'` (`<そのパス>` is that script's path). If the JSON contains 「'」, pass it on standard input instead of as an argument
- JSON fields: `rule_id`, `scene` (the case name), `reason`, `excerpt` (the passage, up to 20 characters)
- If the file does not exist (such as on claude.ai), do not save. Saved candidates can be turned into Issues with the `docs-rules-feedback` skill
