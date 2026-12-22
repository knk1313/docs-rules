# 禁止語のケース

[rules/forbidden-words.md](../../skills/docs-rules/rules/forbidden-words.md)のルールごとの誤例（ng）と正例（ok）。書き方は[README.md](README.md)を参照。

## FW-001

```markdown ng
設定を変更することができる。
```

```markdown ok
設定を変更できる。
```

拡張子が`.txt`の文書も、記法のほかのルールは検査する。

```text ng
設定を変更することができる。
```

## FW-002

```markdown ng
動作確認を行った。
```

```markdown ng
調査を実施する。
```

```markdown ok
動作を確認した。
```

## FW-003

```markdown ng
結論から言うと、再起動で直る。
```

```markdown ng
参考になれば幸いです。
```

```markdown ok
再起動で直る。
```

## FW-004

```markdown ng
まず最初に設定を見る。
```

```markdown ng
約20名くらい集まった。
```

```markdown ok
最初に設定を見る。
```

```markdown ok
台風で被害を被った。
```
