# Markdown記法のケース

[rules/markup.md](../../skills/docs-rules/rules/markup.md)のルールごとの誤例（ng）と正例（ok）。書き方は[README.md](README.md)を参照。

## MKD-001

```markdown ng
# 見出し

### 小見出し
```

```markdown ok
# 見出し

## 小見出し
```

## MKD-002

```markdown ng
## 見出し

本文を書く。
```

```markdown ok
# 見出し

本文を書く。
```

```markdown ok body
## 機能要望の概要

本文を書く。
```

```markdown ng body
# 題名

# 二つ目の見出し1
```

拡張子が`.txt`の文書は、Markdownの記法のルールを検査しない（#36）。

```text ok
私は、この本を読んで設計の考え方を学んだ。
```

## MKD-003

```markdown ng
# 見出し

##小見出し
```

```markdown ok
# 見出し

## 小見出し
```

## MKD-004

```markdown ng
# 見出し

* 項目
* 項目
```

```markdown ok
# 見出し

- 項目
- 項目
```

## MKD-005

```markdown ng
# 見出し

1. 設定を開く
3. 保存する
```

```markdown ok
# 見出し

1. 設定を開く
2. 保存する
```

## MKD-006

```markdown ng
# 見出し

-  項目
```

```markdown ok
# 見出し

- 項目
```

## MKD-007

```markdown ng
# 見出し

次の項目を見る。
- 設定
```

```markdown ok
# 見出し

次の項目を見る。

- 設定
```

## MKD-008

````markdown ng
# 見出し

```
npm ci
```
````

````markdown ok
# 見出し

```bash
npm ci
```
````

## MKD-009

```markdown ng
# 見出し

前に__かならず__内容を見る。
```

```markdown ok
# 見出し

前に**かならず**内容を見る。
```

## MKD-010

```markdown ng
# 見出し

手順は[こちら](https://example.com/guide)を見る。
```

```markdown ok
# 見出し

手順は[設定ガイド](https://example.com/guide)を見る。
```

## MKD-011

```markdown ng
# 見出し

![](flow.png)
```

```markdown ok
# 見出し

![採点の流れ](flow.png)
```

## MKD-015

```markdown ng
# 見出し

**結論**：設定を変える。
```

```markdown ok
# 見出し

設定を変えれば直る。
```

```markdown ok
# 見出し

- **用語**：説明
```

## MKD-013

```markdown ng
# 見出し

本文を書く。{{U+0020}}{{U+0020}}{{U+0020}}
```

```markdown ok
# 見出し

本文を書く。
```

## MKD-014

```markdown ng
# 見出し

| 項目 | 値 |
| --- | --- |
| 設定 |
```

```markdown ng
# 見出し

| 項目 | 値 |
|---|---|
| 設定 | 既定 |
```

```markdown ok
# 見出し

| 項目 | 値 |
| --- | --- |
| 設定 | 既定 |
```
