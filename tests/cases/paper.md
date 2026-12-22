# 論文のケース

[rules/paper.md](../../skills/docs-rules/rules/paper.md)のルールごとの誤例（ng）と正例（ok）。論文だけのルールのため、`paper`を付けて検査する。書き方は[README.md](README.md)を参照。

## PCK-001

```markdown ng paper
# 題名

![流れ](a.png)

図1に流れを示す。
```

```markdown ng paper
# 題名

図1：流れ

![流れ](a.png)
```

```markdown ng paper
# 題名

| 手法 | 値 |
| --- | ---: |
| A | 1 |
```

```markdown ok paper
# 題名

![流れ](a.png)

図1：流れ

![構成](b.png)
図2：構成

表1：結果

| 手法 | 値 |
| --- | ---: |
| A | 1 |

| 手法 | 値 |
| --- | ---: |
| B | 2 |

表2：別の結果
```

代替テキストが「図1：」の形なら、キャプションとみなす（#36）。

```markdown ok paper
# 見本の論文

結果を図1に示す。

![図1：手法ごとの件数](figure.svg)
```

```markdown ok paper
# 題名

図1と図2に流れを示す。

![図1：流れ](a.png)

![図2：構成](b.png)
```

番号のない代替テキストと、表の番号の代替テキストは、図のキャプションにしない。

```markdown ng paper
# 題名

![手法ごとの件数](figure.svg)
```

```markdown ng paper
# 題名

![表1：結果](table.png)
```

論文として検査しないときは、論文だけのルールを適用しない。

```markdown ok
# 題名

![流れ](a.png)
```

## PCK-002

```markdown ng paper
# 題名

流れを示す。

![流れ](a.png)

図1：流れ
```

```markdown ng paper
# 題名

図1と図5に示す。

![流れ](a.png)

図1：流れ
```

```markdown ok paper
# 題名

図1〜3に流れを示す。代表3名が地図2枚を使った。文献[3]の図9も参照する。

![流れ](a.png)

図1：流れ

![流れ](b.png)

図2：流れ

![流れ](c.png)

図3：流れ
```

代替テキストのキャプションも、本文の参照と突き合わせる。

```markdown ng paper
# 題名

流れを示す。

![図1：流れ](a.png)
```

```markdown ok paper
# 題名

図1と図2に流れを示す。

![図1：流れ](a.png)

![構成](b.png)

図2：構成
```

## PCK-003

```markdown ng paper
# 題名

![流れ](a.png)

図1：流れ

![流れ](b.png)

図3：流れ
```

```markdown ng paper
# 題名

![図1：流れ](a.png)

![図3：流れ](b.png)
```

```markdown ok paper
# 題名

![流れ](a.png)

図1：流れ

表1：結果

| 手法 | 値 |
| --- | ---: |
| A | 1 |

![流れ](b.png)

図2：流れ
```

## PCK-004

```markdown ng paper
データは12000文である。
```

```markdown ng paper
データは2000件である。
```

```markdown ok paper
2024年に12,000文を集めた。Smith (2023) はarXiv:2301.12345とGPT4096を使った。期間は2024-01からで、$N=5000$とする。値は0.12345である。
```

引用ブロックの中は指摘しない（#36）。引用の外は指摘する。

```markdown ok paper
# 見本の論文

入力の例を次に示す。

> 倉庫から駅までは約1234m離れています。
```

```markdown ng paper
> 倉庫から駅までは約1234m離れています。

データは12000文である。
```

## PCK-005

```markdown ng paper
| 手法 | 値 |
| --- | --- |
| A | 0.90 |
| B | 0.85 |
```

```markdown ok paper
| 手法 | 値 | 備考 |
| --- | ---: | --- |
| A | **0.90** | 2024年版 |
| B | - | 3 |
| C | 0.85 | 4 |
```

## PCK-006

```markdown ng paper
| 手法 | 値 |
| --- | ---: |
| A | 0.9 |
| B | 0.85 |
```

```markdown ok paper
| 手法 | 値 | 件数 |
| --- | ---: | ---: |
| A | 0.90 | 10 |
| B | 0.85 | 1,200 |
```

## PCK-007

```markdown ng paper
既存の手法は、計算量が問題である。
```

```markdown ok paper
既存の手法は計算量が大きく、長い文書を処理できない。この問題を解決する。
```

## PCK-008

```markdown ng paper
# 題名

先行研究がある[1, 3]。

## 参考文献

[1] 山田太郎. 文書の校正. 言語研究, pp. 1-8, 2024.
```

```markdown ng paper
# 題名

先行研究がある[1]。

## 参考文献

1. 山田太郎. 文書の校正. 言語研究, pp. 1-8, 2024.
2. 鈴木花子. 文書の評価. 言語研究, pp. 9-16, 2024.
```

```markdown ok paper
# 題名

先行研究がある[1-3]。値は[0, 1]の範囲にある。

## 5. 参考文献

[1] 山田太郎. 文書の校正. 言語研究, pp. 1-8, 2024.
[2] 鈴木花子. 文書の評価. 言語研究, pp. 9-16, 2024.

[3] 佐藤次郎. 文書の分類. 言語研究, pp. 17-24, 2024.
```

```markdown ok paper
# 題名

文献をbibファイルで管理する[1]。
```

## PCK-009

```markdown ng paper
# 題名

## 参考文献

[1] 山田太郎. 文書の校正. 言語研究, pp. 1-8.
```

```markdown ng paper
# 題名

## 参考文献

- 山田太郎. 文書の校正. 言語研究, 2024.
```

```markdown ok paper
# 題名

## 参考文献

[1] 山田太郎. 文書の校正. 言語研究, pp. 1-8, 2024.
[2] A. Smith. Proofreading. arXiv:2301.12345, 2023.
```

## PCK-010

```markdown ng paper
# 題名

## 3. 提案手法

入力を分ける。

## 4. 評価実験

![結果](a.png)
```

```markdown ok paper
# 題名

## 第3章 提案手法

### 概要

![流れ](a.png)

図1：流れ
```
