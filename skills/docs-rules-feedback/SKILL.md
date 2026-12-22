---
name: docs-rules-feedback
description: docs-rulesスキルの改善点を、GitHubのIssueにするときに使う。「改善点をIssueにして」「docs-rulesの改善点を報告して」「たまった改善点を出して」と依頼されたときに、docs-rulesのセッションでためた改善点の候補をまとめ、利用者の承認を得てからIssueを出すための手順。
---

# docs-rules-feedback

Turn the improvement candidates collected in sessions that used the docs-rules skill into Issue drafts and file them. Candidates accumulate in a file on the user's machine through the 「改善点の候補」 (improvement candidates) procedure in the docs-rules SKILL.md. This skill does not write documents.

Write the Issue drafts and your replies in Japanese.

## 1. Read the candidates

Run `node <このスキルのディレクトリ>/scripts/feedback.mjs list` and read the collected candidates. `<このスキルのディレクトリ>` (this skill's directory) is the absolute path of the directory containing this SKILL.md.

- If there are 0 candidates, tell the user and stop
- If `node` is missing, say that the candidates cannot be read and stop
- If the user gave candidates directly in the session, add those too

## 2. Decide the destination

- The default is `knk1313/docs-rules`
- If the user names another repository (such as their organization's fork), use that

## 3. Group the candidates

Group candidates by the pair of `rule_id` and `scene`, one Issue per group. Group candidates without a `rule_id` (such as places fixed by hand because a rule was missing) by `scene`.

- Search both open and closed Issues for the same problem with `gh issue list --repo <出す先> --state all --search "<rule_id>"` (`<出す先>` is the destination)
- If an Issue for the same problem exists, do not open a new one; draft a comment on that Issue

## 4. Draft

Fill every field following the headings of the templates in the destination's `.github/ISSUE_TEMPLATE/`. Choose the template by case.

| Case (場面) | Template | Title prefix |
| --- | --- | --- |
| 誤検出、直せない違反 | `バグ修正.md` | `fix:` |
| 手で直した箇所 | `機能追加.md` | `feat:` |

- 「誰が書いたか」 (who wrote it): write that an AI agent wrote it, plus your model, harness, and its version
- 「人が書く要約」 (human-written summary): write the requester's instruction in their own words
- 「発生環境」 (environment): write the docs-rules version, installation method, harness, model, and OS as far as known. Write 「不明」 for unknown items
- Put the candidate's `recorded_at` and `reason` under the matching headings
- Do not include `excerpt` (a quote from the user's document) by default. Tell the user that including it makes reproduction easier, and include it only for candidates the user approves

## 5. Get approval, then file

1. Show the user every draft and ask whether to file it. Do not file drafts that were not approved
2. File approved drafts with `gh issue create --repo <出す先> --title <タイトル> --body-file <下書きのファイル>`. Post comment drafts with `gh issue comment`
3. Give the user the URL of each filed Issue or comment
4. Delete the filed candidates with `node <このスキルのディレクトリ>/scripts/feedback.mjs remove <id> ...`. Keep the candidates you did not file

If `gh` is missing or not authenticated, return the draft Markdown and stop. Do not delete the candidates.
