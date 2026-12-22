# Record improvement candidates (改善点の候補を残す)

Read this when you have a candidate to record. Add each one to the report in this form.

```text
改善点の候補：GRM-005（誤検出）「表示が崩れる不具合が見つかった」の二つの「が」を指摘したが、別々の述語に掛かる
```

After writing the report, if `<スキルのディレクトリ>/../docs-rules-feedback/scripts/feedback.mjs` exists, save the candidates one at a time.

- Command: `node <そのパス> add '<JSON>'` (`<そのパス>` is that script's path). If the JSON contains 「'」, pass it on standard input instead of as an argument
- JSON fields: `rule_id`, `scene` (the case name: 「誤検出」「直せない違反」「手で直した箇所」), `reason`, `excerpt` (the passage, up to 20 characters)
- If the file does not exist (such as on claude.ai), do not save. Saved candidates can be turned into Issues with the `docs-rules-feedback` skill
