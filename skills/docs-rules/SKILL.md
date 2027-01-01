---
name: docs-rules
description: 日本語のMarkdown文書をファイルとして書く・直すときに使う。README、手順書、報告、仕様、議事録、論文、IssueやPRの本文などを書くとき、「文書にして」「書き直して」「校正して」「この説明文を直して」と依頼されたときに、表記・文体・Markdown記法のルールに沿って書き、機械の検査で確かめるための手順。チャットでの短い返答や、ファイルを作らない要約には使わない。
---

# docs-rules

Write Japanese documents to shared rules and verify them by machine. Write the documents, the report, and your replies in Japanese.

`<スキルのディレクトリ>` is the absolute path of the directory containing this SKILL.md ("Base directory for this skill" in Claude Code).

Do not read `rules/` (machine-checked rules), `guides/` (judgment-based guidelines), or `references/` (procedures for specific cases) through. Read only what a step below names.

## 1. Learn the key points before writing (書く前の要点を押さえる)

Avoid patterns common in generated text that machines detect poorly.

- Put the conclusion first. No preamble such as 「本稿では」, no summary of the body at the end (WRT-003, WRT-007)
- Make one point per sentence (WRT-008), but do not chop related content into fragments; join cause and result (WRT-029)
- Do not invent facts, reasons, or promises that were not given. Mark a missing value as 「【日時】」, and ask the user when the content itself is missing (WRT-028)
- For things the writer used or did, write the writer's own results first. If they were not given, ask; do not fill in with reviews or other people's cases (WRT-030)
- Leave out numbers and calculations the reader will not use to decide or act (WRT-031), and disclaimers that apply to anything (「個人差はありますが」). Keep warnings on safety, cost, and contracts (WRT-032)
- Fit the length and structure of sections to the content; do not repeat the same pattern 3 times in a row (WRT-005)
- Write cause and history as prose; use bullets only for independent items (WRT-006)
- Do not negate something nobody said (「AではなくB」), or list 3 items just for rhythm (WRT-018, WRT-019)
- No stock phrases, exaggeration, or vague words such as 「温度感」; write what changes and how (WRT-015, WRT-016)
- Do not write that a tool 「寄り添う」 or 「支える」, or get by with metaphorical verbs (WRT-020)
- State verified facts flatly, and mark guesses and unverified points as such (WRT-017)
- Explain technical terms and abbreviations at first use (WRT-013)
- Use one word per concept throughout the document (WRT-023)
- Write for a reader who never saw the conversation. Do not mention the request or instructions (「ご要望に合わせ」), and include the user's illustrative examples only when the document needs them (WRT-022)
- When a format or template is specified, follow it exactly; add no headings or content unless instructed (WRT-001)
- After a fact or an example, do not restate its point or add its significance (「〜を浮き彫りにしている」) (WRT-025)
- Make the person or thing that acts the subject, and write actions as verbs, not as abstract nouns (WRT-026)
- Use terms established in the field, not literal translations from English or coined words. Do not turn established loanwords into native Japanese words (「ブランチ」→「枝」) (WRT-027)
- When revising, do not add content absent from the original, or change the degree of certainty or obligation (必須, 推奨, 任意) (WRT-002). Fix only the places with a problem and within the requested scope, and do not swap one stock pattern for another (WRT-024)

Also avoid the violations the checks often report.

- Do not mix 常体 and 敬体 (GRM-001)
- Keep each sentence within 100 characters, with at most 3 「、」 (GRM-022, GRM-023)
- Do not repeat the same particle within a sentence, or chain 3 or more nouns with 「の」 (GRM-005)
- No space between full-width and half-width characters. Punctuate with 「。」 and 「、」 (NOT-022, NOT-002)
- In Japanese text, use full-width 「！」「？」「（）」「：」 and 「〜」 (1時〜2時) (NOT-003, NOT-044, NOT-045). Do not add 「！」 for emphasis
- Do not run 7 or more kanji together (NOT-040)
- Write 「〜できる」, not a longer form, and do not attach 「〜を行う」 to action nouns (FW-001, FW-002)
- Do not start a paragraph with a bold label and a colon (MKD-015)

Then decide the document's role from its reader and purpose, and read that guideline section (WRT-001). Skip this for short documents and fixes of a few lines.

```bash
node <スキルのディレクトリ>/evaluators/lookup.mjs DOC-002
```

- DOC-001 README
- DOC-002 手順書とガイド
- DOC-003 仕様と設計の文書
- DOC-004 調査と分析の報告
- DOC-005 議事録
- DOC-006 提案と検討のメモ
- DOC-007 作業の報告とまとめ
- DOC-008 IssueとPR
- DOC-009 リリースノートと変更履歴
- DOC-010 論文 (also read `guides/paper.md` through)
- DOC-011 障害と事故の報告

The same command shows any key point in detail (example: `lookup.mjs WRT-005 WRT-018`).

## 2. Write

Follow the key points and the role section, and save the document to a file. When revising an existing document, first copy the original to another file for step 6.

## 3. Check and fix

1. Run `node <スキルのディレクトリ>/evaluators/score.mjs <文書のパス> > <JSONのパス>`. Put the JSON in a working location separate from the document
2. Read only the violated rule sections with `node <スキルのディレクトリ>/evaluators/lookup.mjs --violations <JSONのパス>`
3. Fix each item in `violations`, located by `line` and `excerpt`, following its section and `fix`. If `rule_id` is `null`, follow `message`
4. Check again until no violations remain or the same violation remains twice in a row, at most 3 times. Read a section only for a new rule ID

Options by document type:

- Issue and PR bodies: add `--body` (the body need not start with a level-1 heading)
- Academic papers in Markdown: add `--paper` (adds the paper-only `PCK-` rules)
- LaTeX (`.tex`): no option. Pass the main file and all chapter files together. `fix` applies to the extracted body text, so keep the math and commands

Exit codes: 0 no violations, 1 violations, 2 bad arguments (fix them), 3 the tool could not run. On 3, or if `node` is missing, skip the check, say so in the report, and check by eye against `notation.md`, `grammar.md`, `forbidden-words.md`, `markup.md`, and `structure.md` in `rules/` (plus `paper.md` for academic papers).

## 4. Fix according to severity and confidence

- Fix `severity` 「誤り」 first, then 「推奨」
- For `confidence` 「中」, first confirm in the text that it really breaks the rule. If it does not, leave it and report it under 「残した指摘」
- Do not fix places where a fix would change the meaning, such as proper nouns and quotations

## 5. Confirm the majority form

When `message` says 「どちらにそろえるかを利用者に確かめる」 (NOT-045), do not choose a form yourself. Ask the user, showing the count of each form in `message`, then unify and check again. If you cannot ask, leave it and report it under 「残した指摘」.

## 6. Check for differences in meaning (意味の差分を確かめる)

Only after revising an existing document: follow `references/meaning-diff.md` to confirm that numbers, negations, and certainty did not change.

## 7. Have a reader without context read it (文脈のない読み手に読ませる)

Only after newly writing or substantially rewriting a document others will read (README, procedure, report, spec): follow `references/fresh-reader.md`. If you cannot start a subagent (such as on claude.ai), skip this and say so in the report.

## 8. Report

Give the check results in a reply separate from the document.

```text
検査の結果：直した違反5件（NOT-022、FW-001ほか）、残った違反1件
- 残った違反：GRM-005「担当者に今日中に」（2回続けて残った）
- 残した指摘：GRM-021「取らせていただけますか」（許可を求める本来の使い方）
意味の差分：数値と否定の変化なし。「おそらく」が消えていたため戻した
文脈のない読み手：用語「prh」の説明がないと指摘され、初出に説明を足した
```

- With no violations from the start, write only 「検査の結果：違反なし」
- If you skipped the check, note that on the first line
- Omit the lines for 6 and 7 if they did not apply. If the environment prevented them, say so

## 9. Record improvement candidates (改善点の候補を残す)

If one of these happened, follow `references/improvement-candidates.md`. Otherwise write nothing.

- 誤検出: the check flagged a place that does not break the rule
- 直せない違反: the same violation remained twice in a row
- 手で直した箇所: the user fixed your output because a rule was missing
- A `guides/` guideline (`WRT-`, `DOC-`, `PAP-`) did not fit or was insufficient
