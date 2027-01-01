# Check for differences in meaning (意味の差分を確かめる)

Read this after revising an existing document.

1. Run `node <スキルのディレクトリ>/evaluators/diff.mjs <直す前の文書> <直した後の文書>` (original, revised)
2. For each word in the output `changes`, compare the `lines_before` lines of the original with the `lines_after` lines of the revision. The 5 kinds compared are numbers (with the sign, 「万」, 「約」, and 「以上」), dates and times, negations, certainty (「必ず」「おそらく」 and so on), and alphabetic text, code, and URLs
3. Restore the original form for changes in meaning that were not requested (a number changed, a negation disappeared, 「おそらく」 disappeared and the statement became definite, and so on). Keep changes that were requested

- Exit codes: 0 means no changed words, 1 changed words, 2 bad arguments
- Forms changed by notation rules (full-width and half-width digits, 「しません」 and 「しない」, and so on) count as the same word, so they do not appear
